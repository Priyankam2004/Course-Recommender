"""
RecMind Recommender Service — FastAPI Application.

Upgraded architecture:
  - VectorService (FAISS + SentenceTransformers) for semantic search
  - TFIDFFallbackService as backup when FAISS is unavailable
  - StorageBackend (disk-based, swappable to MongoDB/PostgreSQL)
  - CollaborativeFilter (storage-backed, persistent)
  - TopicModelService (per-topic ML ranking models)
  - DataPipeline (Fetch → Parquet → Embed → Index)
  - HybridRanker (3-tier adaptive scoring)
"""

import os
import json
from contextlib import asynccontextmanager

from fastapi import FastAPI, Query, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
from dotenv import load_dotenv

load_dotenv()

# ── Configuration ──────────────────────────────────────────────────

EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2")
FAISS_INDEX_PATH = os.getenv("FAISS_INDEX_PATH", "data/faiss_index")
STORAGE_BACKEND = os.getenv("STORAGE_BACKEND", "disk")
STORAGE_PATH = os.getenv("STORAGE_PATH", "data/storage")
GITHUB_TOKEN = os.getenv("GITHUB_TOKEN", "")
YOUTUBE_API_KEY = os.getenv("YOUTUBE_API_KEY", "")
PARQUET_REFRESH_DAYS = int(os.getenv("PARQUET_REFRESH_DAYS", "7"))
MODEL_RETRAIN_DAYS = int(os.getenv("MODEL_RETRAIN_DAYS", "3"))
MODEL_RETRAIN_MIN_INTERACTIONS = int(os.getenv("MODEL_RETRAIN_MIN_INTERACTIONS", "50"))

# ── Service Initialization ─────────────────────────────────────────

from models.vector_service import VectorService
from models.embeddings import TFIDFFallbackService
from services.storage_backend import create_storage_backend
from services.ranking_service import HybridRanker
from services.topic_model_service import TopicModelService
from services.data_pipeline import DataPipeline

# Storage backend (disk by default, easily swap to mongodb)
storage = create_storage_backend(
    backend_type=STORAGE_BACKEND,
    base_path=STORAGE_PATH,
)

# Vector service (SentenceTransformers + FAISS)
vector_service = VectorService(
    model_name=EMBEDDING_MODEL,
    index_path=FAISS_INDEX_PATH,
)

# TF-IDF fallback
tfidf_fallback = TFIDFFallbackService()

# Topic model service
topic_model_service = TopicModelService(
    models_dir="trained_models",
    retrain_days=MODEL_RETRAIN_DAYS,
    retrain_min_interactions=MODEL_RETRAIN_MIN_INTERACTIONS,
)

# Hybrid ranker
ranker = HybridRanker(
    vector_service=vector_service,
    storage=storage,
    topic_model_service=topic_model_service,
    tfidf_fallback=tfidf_fallback,
)

# Data pipeline
pipeline = DataPipeline(
    storage=storage,
    vector_service=vector_service,
    github_token=GITHUB_TOKEN,
    youtube_api_key=YOUTUBE_API_KEY,
    parquet_refresh_days=PARQUET_REFRESH_DAYS,
)


# ── Startup / Shutdown ─────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application startup and shutdown lifecycle."""
    # STARTUP
    print("🚀 RecMind Recommender starting up...")

    # 1. Check if storage has any data; if not, ingest seed data
    if storage.get_resource_count() == 0:
        seed_path = os.path.join(os.path.dirname(__file__), "data", "seed_resources.json")
        if os.path.exists(seed_path):
            print("📦 No data in storage — running seed migration...")
            result = pipeline.ingest_seed_data(seed_path)
            print(f"   Migration result: {result}")
    else:
        print(f"✅ Storage has {storage.get_resource_count()} resources")
        # Ensure FAISS index is loaded or rebuilt
        if not vector_service.is_indexed:
            print("🔄 Rebuilding FAISS index from storage...")
            all_resources = storage.get_all_resources()
            vector_service.index_resources(all_resources)

    # 2. Load TF-IDF fallback from storage data
    all_resources = storage.get_all_resources()
    if all_resources:
        tfidf_fallback.index_resources(all_resources)
        print(f"✅ TF-IDF fallback indexed {len(all_resources)} resources")

    # 3. Load CF interactions from storage
    ranker.load_cf_from_storage()

    print(f"✅ System ready — {vector_service.total_vectors} vectors, "
          f"{storage.get_resource_count()} resources, "
          f"{storage.get_interaction_count()} interactions, "
          f"{len(topic_model_service.list_models())} topic models")

    yield

    # SHUTDOWN
    print("👋 RecMind Recommender shutting down...")
    vector_service.save_index()


# ── App Creation ───────────────────────────────────────────────────

app = FastAPI(
    title="RecMind Recommender",
    version="2.0.0",
    description="Scalable semantic recommendation engine with FAISS, CF, and topic-specific models.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Request / Response Models ──────────────────────────────────────

class RecommendationRequest(BaseModel):
    query: str
    topic: Optional[str] = None
    user_id: Optional[str] = None
    limit: int = 10


class InteractionRequest(BaseModel):
    user_id: str
    resource_id: str
    type: str = "view"
    weight: float = 1.0
    value: float = 1.0


class FetchTopicRequest(BaseModel):
    topic: str
    force_refresh: bool = False


class TrainTopicRequest(BaseModel):
    topic: str


# ── Health & Info ──────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "recmind-recommender",
        "version": "2.1.0",
        "resources": storage.get_resource_count(),
        "vectors": vector_service.total_vectors,
        "interactions": storage.get_interaction_count(),
        "topic_models": len(topic_model_service.list_models()),
        "storage_backend": STORAGE_BACKEND,
        "lightfm": ranker.cf.get_stats(),
    }


# ── Recommendation Endpoints ──────────────────────────────────────

@app.get("/recommend")
async def recommend(
    query: str = Query(..., description="Search query"),
    topic: Optional[str] = Query(None),
    user_id: Optional[str] = Query(None),
    limit: int = Query(10, ge=1, le=50),
):
    """Get hybrid recommendations combining semantic search, CF, and topic models."""
    results = ranker.get_recommendations(
        query=query,
        topic=topic,
        user_id=user_id,
        limit=limit,
    )
    return {"resources": results, "query": query, "source": "hybrid"}


@app.post("/recommend")
async def recommend_post(request: RecommendationRequest):
    """Get recommendations via POST."""
    results = ranker.get_recommendations(
        query=request.query,
        topic=request.topic,
        user_id=request.user_id,
        limit=request.limit,
    )
    return {"resources": results, "query": request.query, "source": "hybrid"}


# ── Resource Endpoints ─────────────────────────────────────────────

@app.get("/topics")
async def get_topics():
    """Get all available topics."""
    topics = storage.get_topics()
    return {"topics": topics}


@app.get("/similar/{resource_id}")
async def get_similar(resource_id: str, limit: int = 5):
    """Get similar resources using vector similarity."""
    results = vector_service.get_similar(resource_id, limit)
    return {"resources": results}


@app.post("/index")
async def index_resources(resources: List[dict]):
    """Index new resources into storage and FAISS."""
    new_count = storage.bulk_upsert_resources(resources)
    stored = storage.get_all_resources()
    indexed = vector_service.add_resources(stored[-new_count:] if new_count > 0 else [])
    return {"stored": new_count, "indexed": indexed}


# ── Interaction Endpoints ──────────────────────────────────────────

@app.post("/interaction")
async def record_interaction(data: InteractionRequest, background_tasks: BackgroundTasks):
    """Record user interaction for CF and trigger retraining check."""
    ranker.record_interaction(
        user_id=data.user_id,
        resource_id=data.resource_id,
        interaction_type=data.type,
        weight=data.weight,
    )

    # Check if we should retrain any topic model in background
    resource = storage.get_resource(data.resource_id)
    if resource:
        topic = resource.get("topic", "")
        if topic:
            background_tasks.add_task(ranker.try_retrain_topic_model, topic)

    return {"success": True}


@app.post("/train")
async def train_cf_model():
    """Trigger LightFM collaborative filtering model training."""
    success = ranker.train_collaborative_model()
    return {
        "success": success,
        "message": "LightFM model trained" if success else "Not enough data",
        "lightfm_stats": ranker.cf.get_stats(),
    }


# ── Pipeline Endpoints ─────────────────────────────────────────────

@app.post("/pipeline/fetch")
async def fetch_topic(request: FetchTopicRequest, background_tasks: BackgroundTasks):
    """Trigger data pipeline for a specific topic."""
    result = pipeline.fetch_topic(request.topic, force_refresh=request.force_refresh)

    # Also update TF-IDF fallback
    background_tasks.add_task(_refresh_tfidf)

    return result


@app.post("/pipeline/refresh")
async def refresh_topics(background_tasks: BackgroundTasks):
    """Refresh all stale topic data."""
    results = pipeline.refresh_stale_topics()
    background_tasks.add_task(_refresh_tfidf)
    return {"refreshed": len(results), "results": results}


@app.get("/pipeline/status")
async def pipeline_status():
    """Get pipeline and system status."""
    return {
        "storage_backend": STORAGE_BACKEND,
        "total_resources": storage.get_resource_count(),
        "total_vectors": vector_service.total_vectors,
        "total_interactions": storage.get_interaction_count(),
        "topics": storage.get_topics(),
        "topic_models": topic_model_service.list_models(),
        "faiss_indexed": vector_service.is_indexed,
        "tfidf_indexed": tfidf_fallback.is_indexed,
        "config": {
            "embedding_model": EMBEDDING_MODEL,
            "parquet_refresh_days": PARQUET_REFRESH_DAYS,
            "model_retrain_days": MODEL_RETRAIN_DAYS,
            "model_retrain_min_interactions": MODEL_RETRAIN_MIN_INTERACTIONS,
        },
    }


# ── Topic Model Endpoints ─────────────────────────────────────────

@app.post("/train/topic")
async def train_topic_model(request: TrainTopicRequest):
    """Train/retrain a topic-specific ranking model."""
    success = ranker.try_retrain_topic_model(request.topic)
    info = topic_model_service.get_model_info(request.topic)
    return {"success": success, "model_info": info}


@app.get("/models")
async def list_topic_models():
    """List all trained topic models."""
    return {"models": topic_model_service.list_models()}


# ── Helpers ────────────────────────────────────────────────────────

def _refresh_tfidf():
    """Refresh TF-IDF fallback index with current storage data."""
    all_resources = storage.get_all_resources()
    if all_resources:
        tfidf_fallback.index_resources(all_resources)
