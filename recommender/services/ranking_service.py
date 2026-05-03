"""
Hybrid Ranking Service — 3-tier adaptive scoring.

Combines:
  - Semantic search (VectorService / FAISS)
  - Collaborative filtering (LightFM hybrid matrix factorization)
  - Popularity + recency heuristics
  - Per-topic ML models (when available)

Scoring tiers:
  Tier 1 (Cold Start):  0.60 * semantic + 0.30 * popularity + 0.10 * recency
  Tier 2 (With CF):     0.35 * semantic + 0.40 * CF + 0.20 * popularity + 0.05 * recency
  Tier 3 (Topic Model): model.predict([semantic, cf, popularity, recency, affinity])
"""

import math
import numpy as np
from datetime import datetime, timezone
from typing import Optional, List, Dict
from collections import defaultdict

from models.vector_service import VectorService
from models.embeddings import TFIDFFallbackService
from services.storage_backend import StorageBackend
from services.topic_model_service import TopicModelService
from services.lightfm_filter import LightFMFilter


class HybridRanker:
    """Combines semantic search, CF, heuristics, and topic models for hybrid recommendations."""

    INTERACTION_WEIGHTS = {
        "view": 1, "click": 2, "like": 3, "save": 4,
        "rating": 5, "dwell_time": 1, "complete": 5,
    }

    def __init__(
        self,
        vector_service: VectorService,
        storage: StorageBackend,
        topic_model_service: TopicModelService,
        tfidf_fallback: Optional[TFIDFFallbackService] = None,
    ):
        self.vector_service = vector_service
        self.storage = storage
        self.topic_model_service = topic_model_service
        self.tfidf_fallback = tfidf_fallback
        self.cf = LightFMFilter(models_dir="trained_models")

    def load_cf_from_storage(self):
        """Load CF interactions from the storage backend."""
        self.cf.load_from_storage(self.storage)

    def record_interaction(
        self,
        user_id: str,
        resource_id: str,
        interaction_type: str,
        weight: float = 1.0,
    ):
        """Record interaction for CF model and persist to storage."""
        actual_weight = self.INTERACTION_WEIGHTS.get(interaction_type, 1) * weight
        self.cf.record_interaction(user_id, resource_id, actual_weight)
        self.storage.record_interaction(
            user_id=user_id,
            resource_id=resource_id,
            interaction_type=interaction_type,
            weight=actual_weight,
        )

    def train_collaborative_model(self) -> bool:
        """Train the LightFM collaborative filtering model."""
        return self.cf.train(storage=self.storage)

    # ── Heuristic Scores ──────────────────────────────────────────

    def _calculate_popularity_score(self, resource: dict) -> float:
        """Calculate unnormalized logarithmic popularity score based on source platform."""
        source = resource.get("source", "")
        if source == "github":
            stars = max(1, resource.get("stars", 1))
            forks = max(1, resource.get("forks", 1))
            watchers = max(1, resource.get("watchers", 1))
            return 0.6 * math.log(stars) + 0.3 * math.log(forks) + 0.1 * math.log(watchers)
        elif source == "youtube":
            views = max(1, resource.get("views", 1))
            likes = max(1, resource.get("likes", 1))
            comments = max(1, resource.get("comments", 1))
            return 0.7 * math.log(views) + 0.2 * math.log(likes) + 0.1 * math.log(comments)

        return math.log(max(1, resource.get("popularity", 1)))

    def _calculate_recency_score(self, resource: dict) -> float:
        """Calculate a recency score from 0 to 1 based on age."""
        date_str = resource.get("created_at") or resource.get("publish_date")
        if not date_str:
            return 0.5

        try:
            date_str = date_str.replace("Z", "+00:00")
            published_date = datetime.fromisoformat(date_str)
            now = datetime.now(timezone.utc)
            if published_date.tzinfo is None:
                published_date = published_date.replace(tzinfo=timezone.utc)
            age_days = max(0, (now - published_date).days)
            score = math.exp(-age_days / 730)
            return max(0.0, min(1.0, score))
        except Exception:
            return 0.5

    def _get_user_topic_affinity(self, user_id: Optional[str], topic: str) -> float:
        """Calculate how much a user has engaged with a specific topic. 0-1 scale."""
        if not user_id:
            return 0.0

        user_interactions = self.storage.get_user_interactions(user_id)
        if not user_interactions:
            return 0.0

        total_weight = 0.0
        topic_weight = 0.0
        for ix in user_interactions:
            w = ix.get("weight", 1.0)
            total_weight += w
            rid = ix.get("resource_id", "")
            resource = self.storage.get_resource(rid)
            if resource and resource.get("topic", "").lower() == topic.lower():
                topic_weight += w

        if total_weight == 0:
            return 0.0

        return min(1.0, topic_weight / total_weight)

    # ── Main Recommendation Engine ─────────────────────────────────

    def get_recommendations(
        self,
        query: str,
        topic: Optional[str] = None,
        user_id: Optional[str] = None,
        limit: int = 10,
    ) -> List[dict]:
        """Get hybrid recommendations with 3-tier scoring and fallback chain."""

        # ── Stage 1: Semantic retrieval (FAISS → TF-IDF → keyword fallback) ──
        candidates = self._retrieve_candidates(query, topic, limit)

        if not candidates:
            return []

        # Filter to strictly allow only GitHub and YouTube resources
        candidates = [r for r in candidates if r.get("source") in ("github", "youtube")]
        if not candidates:
            return []

        # ── Stage 2: Calculate base heuristic scores ──
        for r in candidates:
            r["raw_popularity"] = self._calculate_popularity_score(r)
            r["recency_score"] = self._calculate_recency_score(r)

        # Normalize popularity across candidates
        max_pop = max((r["raw_popularity"] for r in candidates), default=1)
        max_pop = max(max_pop, 0.001)
        for r in candidates:
            r["popularity_score"] = r["raw_popularity"] / max_pop

        # ── Stage 3: Determine scoring tier and compute final scores ──
        effective_topic = topic or self._infer_topic(candidates)
        has_topic_model = effective_topic and self.topic_model_service.has_model(effective_topic)
        has_cf_data = self.cf.has_data and user_id is not None

        if has_topic_model and has_cf_data:
            # ═══ TIER 3: Topic model ranking ═══
            self._apply_tier3_scoring(candidates, user_id, effective_topic)
        elif has_cf_data:
            # ═══ TIER 2: Semantic + CF + heuristics ═══
            self._apply_tier2_scoring(candidates, user_id)
        else:
            # ═══ TIER 1: Cold start — semantic + heuristics ═══
            self._apply_tier1_scoring(candidates)

        candidates.sort(key=lambda x: -x.get("final_score", 0))
        return candidates[:limit]

    # ── Candidate Retrieval with Fallback Chain ────────────────────

    def _retrieve_candidates(self, query: str, topic: Optional[str], limit: int) -> List[dict]:
        """Retrieve candidates: FAISS → TF-IDF → keyword search."""
        candidate_limit = limit * 3

        # Try 1: FAISS vector search
        if self.vector_service.is_indexed:
            try:
                vector_results = self.vector_service.search(query, top_k=candidate_limit, topic=topic)
                if vector_results:
                    # Enrich with full resource data from storage
                    enriched = self._enrich_candidates(vector_results)
                    if enriched:
                        return enriched
            except Exception as e:
                print(f"⚠️ FAISS search failed, falling back: {e}")

        # Try 2: TF-IDF fallback
        if self.tfidf_fallback and self.tfidf_fallback.is_indexed:
            try:
                tfidf_results = self.tfidf_fallback.search(query, topic=topic, limit=candidate_limit)
                if tfidf_results:
                    return tfidf_results
            except Exception as e:
                print(f"⚠️ TF-IDF fallback failed: {e}")

        # Try 3: Keyword search in storage
        keyword_results = self.storage.search_resources_keyword(query, limit=candidate_limit)
        if keyword_results:
            for i, r in enumerate(keyword_results):
                r["semantic_score"] = max(0.3 - i * 0.02, 0.05)  # Synthetic decreasing score
            return keyword_results

        return []

    def _enrich_candidates(self, vector_results: List[dict]) -> List[dict]:
        """Enrich vector search results with full resource data from storage."""
        enriched = []
        for vr in vector_results:
            rid = vr.get("resource_id", "")
            resource = self.storage.get_resource(rid) if rid else None
            if resource:
                # Merge: full resource data + vector search scores
                merged = {**resource}
                merged["semantic_score"] = vr.get("semantic_score", 0.0)
                merged["raw_semantic_score"] = vr.get("raw_semantic_score", 0.0)
                merged["faiss_position"] = vr.get("faiss_position", -1)
                enriched.append(merged)
            else:
                # If not in storage, use vector metadata
                enriched.append({
                    **vr,
                    "semantic_score": vr.get("semantic_score", 0.0),
                })
        return enriched

    # ── Scoring Tiers ──────────────────────────────────────────────

    def _apply_tier1_scoring(self, candidates: List[dict]):
        """Tier 1: Cold start scoring — semantic + popularity + recency."""
        for r in candidates:
            semantic = r.get("semantic_score", 0.0)
            popularity = r.get("popularity_score", 0.0)
            recency = r.get("recency_score", 0.5)
            r["scoring_tier"] = 1
            r["final_score"] = round(
                0.60 * semantic +
                0.30 * popularity +
                0.10 * recency, 4
            )

    def _apply_tier2_scoring(self, candidates: List[dict], user_id: str):
        """Tier 2: Semantic + CF + heuristics."""
        candidate_ids = [r.get("_id", "") for r in candidates]
        cf_scores = self.cf.predict(user_id, len(candidate_ids), candidate_ids)
        cf_score_map = dict(cf_scores)

        # Normalize CF scores
        max_cf = max(cf_score_map.values()) if cf_score_map else 1
        max_cf = max(max_cf, 0.001)
        cf_score_map = {k: v / max_cf for k, v in cf_score_map.items()}

        for r in candidates:
            rid = r.get("_id", "")
            semantic = r.get("semantic_score", 0.0)
            cf_score = cf_score_map.get(rid, 0.0)
            popularity = r.get("popularity_score", 0.0)
            recency = r.get("recency_score", 0.5)

            r["cf_score"] = round(cf_score, 4)
            r["scoring_tier"] = 2
            r["final_score"] = round(
                0.35 * semantic +
                0.40 * cf_score +
                0.20 * popularity +
                0.05 * recency, 4
            )

    def _apply_tier3_scoring(self, candidates: List[dict], user_id: str, topic: str):
        """Tier 3: Topic model prediction."""
        candidate_ids = [r.get("_id", "") for r in candidates]
        cf_scores = self.cf.predict(user_id, len(candidate_ids), candidate_ids)
        cf_score_map = dict(cf_scores)

        max_cf = max(cf_score_map.values()) if cf_score_map else 1
        max_cf = max(max_cf, 0.001)
        cf_score_map = {k: v / max_cf for k, v in cf_score_map.items()}

        user_affinity = self._get_user_topic_affinity(user_id, topic)

        # Build feature matrix
        features = []
        for r in candidates:
            rid = r.get("_id", "")
            features.append([
                r.get("semantic_score", 0.0),
                cf_score_map.get(rid, 0.0),
                r.get("popularity_score", 0.0),
                r.get("recency_score", 0.5),
                user_affinity,
            ])

        features_array = np.array(features, dtype=np.float32)
        predictions = self.topic_model_service.predict(topic, features_array)

        if predictions is not None:
            for i, r in enumerate(candidates):
                rid = r.get("_id", "")
                r["cf_score"] = round(cf_score_map.get(rid, 0.0), 4)
                r["user_topic_affinity"] = round(user_affinity, 4)
                r["scoring_tier"] = 3
                r["final_score"] = round(float(predictions[i]), 4)
        else:
            # Fallback to tier 2 if prediction failed
            self._apply_tier2_scoring(candidates, user_id)

    # ── Helpers ────────────────────────────────────────────────────

    def _infer_topic(self, candidates: List[dict]) -> Optional[str]:
        """Infer the dominant topic from candidates."""
        topic_counts: Dict[str, int] = {}
        for r in candidates:
            t = r.get("topic", "")
            if t:
                topic_counts[t] = topic_counts.get(t, 0) + 1
        if topic_counts:
            return max(topic_counts, key=topic_counts.get)
        return None

    def try_retrain_topic_model(self, topic: str) -> bool:
        """Check if we should retrain the topic model and do it if needed."""
        topic_interactions = self.storage.get_topic_interactions(topic)
        n_interactions = len(topic_interactions)

        if not self.topic_model_service.should_retrain(topic, n_interactions):
            return False

        # Build training data from interactions
        features = []
        labels = []
        for ix in topic_interactions:
            rid = ix.get("resource_id", "")
            resource = self.storage.get_resource(rid)
            if not resource:
                continue

            # Get cached scores or compute
            cached = self.storage.get_computed_scores(rid)
            if cached:
                pop = cached.get("popularity_score", 0.5)
                rec = cached.get("recency_score", 0.5)
            else:
                pop = self._calculate_popularity_score(resource) / 15.0  # rough normalize
                rec = self._calculate_recency_score(resource)

            uid = ix.get("user_id", "")
            affinity = self._get_user_topic_affinity(uid, topic) if uid else 0.0

            features.append([
                0.5,         # placeholder semantic score (unavailable in training)
                0.5,         # placeholder CF score
                min(1.0, pop),
                rec,
                affinity,
            ])
            labels.append(ix.get("weight", 1.0))

        if len(features) < 10:
            return False

        return self.topic_model_service.train_model(
            topic,
            np.array(features, dtype=np.float32),
            np.array(labels, dtype=np.float32),
        )
