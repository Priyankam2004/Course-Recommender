"""
One-time seed data migration script.

Reads the existing seed_resources.json, deduplicates by URL,
stores into the storage backend, and builds the FAISS vector index.

Usage:
    cd recommender
    python scripts/migrate_seed_data.py
"""

import os
import sys

# Add parent directory to path so imports work
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from dotenv import load_dotenv
load_dotenv()

from services.storage_backend import create_storage_backend
from models.vector_service import VectorService
from services.data_pipeline import DataPipeline


def main():
    print("=" * 60)
    print("  RecMind — Seed Data Migration")
    print("=" * 60)

    # Configuration
    storage_backend = os.getenv("STORAGE_BACKEND", "disk")
    storage_path = os.getenv("STORAGE_PATH", "data/storage")
    embedding_model = os.getenv("EMBEDDING_MODEL", "all-MiniLM-L6-v2")
    faiss_index_path = os.getenv("FAISS_INDEX_PATH", "data/faiss_index")

    print(f"\nStorage backend: {storage_backend}")
    print(f"Storage path:    {storage_path}")
    print(f"Embedding model: {embedding_model}")
    print(f"FAISS index:     {faiss_index_path}")

    # Initialize services
    print("\n🔧 Initializing services...")
    storage = create_storage_backend(backend_type=storage_backend, base_path=storage_path)
    vector_service = VectorService(model_name=embedding_model, index_path=faiss_index_path)

    pipeline = DataPipeline(
        storage=storage,
        vector_service=vector_service,
    )

    # Find seed file
    seed_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "seed_resources.json")
    if not os.path.exists(seed_path):
        print(f"\n❌ Seed file not found: {seed_path}")
        sys.exit(1)

    print(f"\n📦 Seed file: {seed_path}")

    # Check if data already exists
    existing_count = storage.get_resource_count()
    if existing_count > 0:
        response = input(f"\n⚠️ Storage already has {existing_count} resources. Re-migrate? [y/N]: ")
        if response.lower() != "y":
            print("Aborted.")
            return

    # Run migration
    print("\n🚀 Starting migration...")
    result = pipeline.ingest_seed_data(seed_path)

    print(f"\n{'=' * 60}")
    print(f"  Migration Complete!")
    print(f"{'=' * 60}")
    print(f"  Total seed resources:  {result.get('total_seed', 0)}")
    print(f"  Unique (deduplicated): {result.get('unique', 0)}")
    print(f"  Newly stored:          {result.get('new_stored', 0)}")
    print(f"  FAISS vectors:         {result.get('total_indexed', 0)}")
    print(f"{'=' * 60}")


if __name__ == "__main__":
    main()
