"""
Storage Backend Abstraction Layer.

Provides an abstract interface for resource/interaction storage,
with a disk-based JSON implementation as the default.

To switch to MongoDB, PostgreSQL, etc., implement a new subclass of
StorageBackend and set STORAGE_BACKEND env var accordingly.
"""

import os
import json
import uuid
import threading
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any


class StorageBackend(ABC):
    """Abstract storage interface — implement this for any database."""

    # ── Resources ──────────────────────────────────────────────────

    @abstractmethod
    def upsert_resource(self, resource: dict) -> str:
        """Insert or update a resource. Returns resource_id.
        Deduplicates on 'url'. If url exists, merges metadata."""
        ...

    @abstractmethod
    def bulk_upsert_resources(self, resources: List[dict]) -> int:
        """Bulk upsert. Returns count of newly inserted resources."""
        ...

    @abstractmethod
    def get_resource(self, resource_id: str) -> Optional[dict]:
        """Get a single resource by its internal ID."""
        ...

    @abstractmethod
    def get_resources_by_topic(self, topic: str) -> List[dict]:
        """Get all resources for a given topic."""
        ...

    @abstractmethod
    def search_resources_keyword(self, query: str, limit: int = 10) -> List[dict]:
        """Keyword fallback search (title + description substring match)."""
        ...

    @abstractmethod
    def get_all_resources(self) -> List[dict]:
        """Return every stored resource."""
        ...

    @abstractmethod
    def get_topics(self) -> List[dict]:
        """Return list of {name, count} for all topics."""
        ...

    @abstractmethod
    def get_resource_count(self) -> int:
        """Total number of resources."""
        ...

    # ── Interactions ───────────────────────────────────────────────

    @abstractmethod
    def record_interaction(
        self,
        user_id: str,
        resource_id: str,
        interaction_type: str,
        weight: float = 1.0,
        value: float = 1.0,
    ) -> dict:
        """Record a user-resource interaction."""
        ...

    @abstractmethod
    def get_user_interactions(self, user_id: str) -> List[dict]:
        """All interactions for a given user."""
        ...

    @abstractmethod
    def get_all_interactions(self) -> List[dict]:
        """All interactions across all users."""
        ...

    @abstractmethod
    def get_topic_interactions(self, topic: str) -> List[dict]:
        """Get interactions for resources of a given topic."""
        ...

    @abstractmethod
    def get_interaction_count(self) -> int:
        """Total number of interactions."""
        ...

    # ── Computed Score Cache ────────────────────────────────────────

    @abstractmethod
    def update_computed_scores(self, resource_id: str, scores: dict):
        """Cache pre-computed popularity/recency scores for a resource."""
        ...

    @abstractmethod
    def get_computed_scores(self, resource_id: str) -> Optional[dict]:
        """Retrieve cached scores."""
        ...


# ═══════════════════════════════════════════════════════════════════
# Disk-Based Implementation (JSON files)
# ═══════════════════════════════════════════════════════════════════


class DiskStorageBackend(StorageBackend):
    """File-based storage using JSON.

    Layout:
        {base_path}/
            resources.json          — list of all resources
            interactions.json       — list of all interactions
            computed_scores.json    — dict of resource_id -> scores
    """

    def __init__(self, base_path: str = "data/storage"):
        self.base_path = base_path
        os.makedirs(base_path, exist_ok=True)

        self._lock = threading.Lock()

        # File paths
        self._resources_path = os.path.join(base_path, "resources.json")
        self._interactions_path = os.path.join(base_path, "interactions.json")
        self._scores_path = os.path.join(base_path, "computed_scores.json")

        # In-memory data (loaded from disk)
        self._resources: List[dict] = []
        self._interactions: List[dict] = []
        self._computed_scores: Dict[str, dict] = {}

        # Indexes (built on load)
        self._url_index: Dict[str, int] = {}      # url -> index in _resources
        self._id_index: Dict[str, int] = {}        # resource_id -> index in _resources
        self._topic_index: Dict[str, List[int]] = {}  # topic -> [indices]

        self._load_all()

    # ── Persistence helpers ────────────────────────────────────────

    def _load_all(self):
        """Load all data from disk into memory."""
        self._resources = self._read_json(self._resources_path, default=[])
        self._interactions = self._read_json(self._interactions_path, default=[])
        self._computed_scores = self._read_json(self._scores_path, default={})
        self._rebuild_indexes()

    def _read_json(self, path: str, default=None):
        if os.path.exists(path):
            try:
                with open(path, "r", encoding="utf-8") as f:
                    return json.load(f)
            except (json.JSONDecodeError, IOError):
                return default if default is not None else []
        return default if default is not None else []

    def _write_json(self, path: str, data):
        tmp_path = path + ".tmp"
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2, default=str)
        # Atomic replace
        if os.path.exists(path):
            os.replace(tmp_path, path)
        else:
            os.rename(tmp_path, path)

    def _save_resources(self):
        self._write_json(self._resources_path, self._resources)

    def _save_interactions(self):
        self._write_json(self._interactions_path, self._interactions)

    def _save_scores(self):
        self._write_json(self._scores_path, self._computed_scores)

    def _rebuild_indexes(self):
        """Rebuild in-memory indexes from the resource list."""
        self._url_index.clear()
        self._id_index.clear()
        self._topic_index.clear()
        for i, r in enumerate(self._resources):
            url = r.get("url", "")
            rid = r.get("_id", "")
            topic = r.get("topic", "Other")
            if url:
                self._url_index[url] = i
            if rid:
                self._id_index[rid] = i
            self._topic_index.setdefault(topic, []).append(i)

    # ── Resources ──────────────────────────────────────────────────

    def upsert_resource(self, resource: dict) -> str:
        with self._lock:
            url = resource.get("url", "")
            if url and url in self._url_index:
                # Update existing
                idx = self._url_index[url]
                existing = self._resources[idx]
                existing.update({k: v for k, v in resource.items() if v is not None})
                self._save_resources()
                return existing["_id"]
            else:
                # Insert new
                rid = resource.get("_id") or str(uuid.uuid4())
                resource["_id"] = rid
                resource.setdefault("created_at_storage", datetime.now(timezone.utc).isoformat())
                idx = len(self._resources)
                self._resources.append(resource)
                if url:
                    self._url_index[url] = idx
                self._id_index[rid] = idx
                topic = resource.get("topic", "Other")
                self._topic_index.setdefault(topic, []).append(idx)
                self._save_resources()
                return rid

    def bulk_upsert_resources(self, resources: List[dict]) -> int:
        new_count = 0
        with self._lock:
            for resource in resources:
                url = resource.get("url", "")
                if url and url in self._url_index:
                    idx = self._url_index[url]
                    existing = self._resources[idx]
                    existing.update({k: v for k, v in resource.items() if v is not None})
                else:
                    rid = resource.get("_id") or str(uuid.uuid4())
                    resource["_id"] = rid
                    resource.setdefault("created_at_storage", datetime.now(timezone.utc).isoformat())
                    idx = len(self._resources)
                    self._resources.append(resource)
                    if url:
                        self._url_index[url] = idx
                    self._id_index[rid] = idx
                    topic = resource.get("topic", "Other")
                    self._topic_index.setdefault(topic, []).append(idx)
                    new_count += 1
            self._save_resources()
        return new_count

    def get_resource(self, resource_id: str) -> Optional[dict]:
        idx = self._id_index.get(resource_id)
        if idx is not None and idx < len(self._resources):
            return self._resources[idx]
        return None

    def get_resources_by_topic(self, topic: str) -> List[dict]:
        indices = self._topic_index.get(topic, [])
        return [self._resources[i] for i in indices if i < len(self._resources)]

    def search_resources_keyword(self, query: str, limit: int = 10) -> List[dict]:
        query_lower = query.lower()
        results = []
        for r in self._resources:
            title = r.get("title", "").lower()
            desc = r.get("description", "").lower()
            tags = " ".join(r.get("tags", [])).lower()
            if query_lower in title or query_lower in desc or query_lower in tags:
                results.append(r)
                if len(results) >= limit:
                    break
        return results

    def get_all_resources(self) -> List[dict]:
        return list(self._resources)

    def get_topics(self) -> List[dict]:
        return [
            {"name": topic, "count": len(indices)}
            for topic, indices in sorted(self._topic_index.items())
        ]

    def get_resource_count(self) -> int:
        return len(self._resources)

    # ── Interactions ───────────────────────────────────────────────

    def record_interaction(
        self,
        user_id: str,
        resource_id: str,
        interaction_type: str,
        weight: float = 1.0,
        value: float = 1.0,
    ) -> dict:
        interaction = {
            "_id": str(uuid.uuid4()),
            "user_id": user_id,
            "resource_id": resource_id,
            "type": interaction_type,
            "weight": weight,
            "value": value,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        with self._lock:
            self._interactions.append(interaction)
            self._save_interactions()
        return interaction

    def get_user_interactions(self, user_id: str) -> List[dict]:
        return [i for i in self._interactions if i.get("user_id") == user_id]

    def get_all_interactions(self) -> List[dict]:
        return list(self._interactions)

    def get_topic_interactions(self, topic: str) -> List[dict]:
        topic_resource_ids = set()
        for idx in self._topic_index.get(topic, []):
            if idx < len(self._resources):
                topic_resource_ids.add(self._resources[idx].get("_id", ""))
        return [
            i for i in self._interactions
            if i.get("resource_id") in topic_resource_ids
        ]

    def get_interaction_count(self) -> int:
        return len(self._interactions)

    # ── Computed Score Cache ────────────────────────────────────────

    def update_computed_scores(self, resource_id: str, scores: dict):
        with self._lock:
            self._computed_scores[resource_id] = scores
            self._save_scores()

    def get_computed_scores(self, resource_id: str) -> Optional[dict]:
        return self._computed_scores.get(resource_id)


# ═══════════════════════════════════════════════════════════════════
# Factory
# ═══════════════════════════════════════════════════════════════════


def create_storage_backend(backend_type: str = "disk", **kwargs) -> StorageBackend:
    """Factory to create a storage backend.

    Supported types:
        - "disk":    DiskStorageBackend(base_path=...)
        - "mongodb": (future) MongoStorageBackend(uri=..., db_name=...)

    To add a new backend:
        1. Create a class that extends StorageBackend
        2. Add a branch here
    """
    if backend_type == "disk":
        base_path = kwargs.get("base_path", "data/storage")
        return DiskStorageBackend(base_path=base_path)
    # elif backend_type == "mongodb":
    #     from services.mongo_storage import MongoStorageBackend
    #     return MongoStorageBackend(
    #         uri=kwargs.get("uri", "mongodb://localhost:27017/recmind"),
    #         db_name=kwargs.get("db_name", "recmind"),
    #     )
    else:
        raise ValueError(f"Unknown storage backend: {backend_type}. Supported: disk, mongodb")
