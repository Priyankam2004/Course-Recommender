"""
Data Pipeline — Fetch → Normalize → Parquet → Storage → FAISS.

Handles the full ingestion flow for new topics:
1. Check if parquet data is fresh
2. Fetch from YouTube / GitHub APIs if stale
3. Normalize data format
4. Save raw data as Parquet files
5. Upsert into storage backend (deduplicated)
6. Add embeddings to FAISS vector index
"""

import os
import time
import json
import requests
import pandas as pd
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional

from services.storage_backend import StorageBackend
from models.vector_service import VectorService


class DataPipeline:
    """Orchestrates data fetching, storage, and indexing."""

    def __init__(
        self,
        storage: StorageBackend,
        vector_service: VectorService,
        github_token: Optional[str] = None,
        youtube_api_key: Optional[str] = None,
        parquet_base_path: str = "data/raw",
        parquet_refresh_days: int = 7,
    ):
        self.storage = storage
        self.vector_service = vector_service
        self.github_token = github_token
        self.youtube_api_key = youtube_api_key
        self.parquet_base = parquet_base_path
        self.parquet_refresh_days = parquet_refresh_days

        # Ensure directories exist
        os.makedirs(os.path.join(parquet_base_path, "youtube"), exist_ok=True)
        os.makedirs(os.path.join(parquet_base_path, "github"), exist_ok=True)

    # ── Public API ─────────────────────────────────────────────────

    def fetch_topic(self, topic: str, force_refresh: bool = False) -> Dict[str, Any]:
        """Full pipeline for a single topic.

        Returns dict with counts of fetched/indexed resources.
        """
        topic_slug = topic.lower().replace(" ", "_")
        github_path = os.path.join(self.parquet_base, "github", f"{topic_slug}.parquet")
        youtube_path = os.path.join(self.parquet_base, "youtube", f"{topic_slug}.parquet")

        github_resources = []
        youtube_resources = []

        # Check freshness and fetch if needed
        if force_refresh or self._is_stale(github_path):
            github_resources = self._fetch_github(topic)
            if github_resources:
                self._save_parquet(github_resources, github_path)
        else:
            github_resources = self._load_parquet(github_path)

        if force_refresh or self._is_stale(youtube_path):
            youtube_resources = self._fetch_youtube(topic)
            if youtube_resources:
                self._save_parquet(youtube_resources, youtube_path)
        else:
            youtube_resources = self._load_parquet(youtube_path)

        all_resources = github_resources + youtube_resources

        if not all_resources:
            return {"topic": topic, "fetched": 0, "indexed": 0}

        # Upsert into storage backend
        new_count = self.storage.bulk_upsert_resources(all_resources)

        # Get the resources back from storage (they now have _id)
        stored_resources = self.storage.get_resources_by_topic(topic)

        # Add to FAISS index
        indexed_count = self.vector_service.add_resources(stored_resources)

        return {
            "topic": topic,
            "fetched": len(all_resources),
            "new_stored": new_count,
            "indexed": indexed_count,
        }

    def ingest_seed_data(self, seed_path: str = "data/seed_resources.json") -> Dict[str, Any]:
        """One-time migration: read seed JSON → storage + FAISS."""
        if not os.path.exists(seed_path):
            print(f"⚠️ Seed file not found: {seed_path}")
            return {"error": "Seed file not found", "count": 0}

        with open(seed_path, "r", encoding="utf-8") as f:
            resources = json.load(f)

        if not resources:
            return {"count": 0}

        # Deduplicate by URL before ingesting
        seen_urls = set()
        unique_resources = []
        for r in resources:
            url = r.get("url", "")
            if url and url not in seen_urls:
                seen_urls.add(url)
                unique_resources.append(r)

        new_count = self.storage.bulk_upsert_resources(unique_resources)

        # Retrieve all resources (now with _id) and build FAISS index
        all_stored = self.storage.get_all_resources()
        self.vector_service.index_resources(all_stored)

        print(f"✅ Seed migration: {len(unique_resources)} unique resources, {new_count} new, {self.vector_service.total_vectors} indexed")
        return {
            "total_seed": len(resources),
            "unique": len(unique_resources),
            "new_stored": new_count,
            "total_indexed": self.vector_service.total_vectors,
        }

    def refresh_stale_topics(self) -> List[Dict[str, Any]]:
        """Refresh all topics that have stale parquet data."""
        topics = self.storage.get_topics()
        results = []
        for t in topics:
            topic_name = t["name"]
            topic_slug = topic_name.lower().replace(" ", "_")
            github_path = os.path.join(self.parquet_base, "github", f"{topic_slug}.parquet")
            if self._is_stale(github_path):
                result = self.fetch_topic(topic_name, force_refresh=True)
                results.append(result)
        return results

    # ── GitHub Fetching ────────────────────────────────────────────

    def _fetch_github(self, topic: str, per_page: int = 10) -> List[dict]:
        """Fetch repos from GitHub Search API with retry."""
        headers = {"Accept": "application/vnd.github.v3+json"}
        if self.github_token:
            headers["Authorization"] = f"token {self.github_token}"

        query = f"topic:{topic.lower().replace(' ', '-')} stars:>500"
        url = f"https://api.github.com/search/repositories?q={query}&sort=stars&order=desc&per_page={per_page}"

        data = self._request_with_retry(url, headers=headers)
        if not data:
            return self._load_parquet_fallback("github", topic)

        resources = []
        for item in data.get("items", []):
            resources.append({
                "title": item["name"],
                "description": item.get("description") or "",
                "url": item["html_url"],
                "source": "github",
                "topic": topic,
                "tags": (item.get("topics") or [])[:5],
                "difficulty": "intermediate",
                "author": item["owner"]["login"],
                "stars": item.get("stargazers_count", 0),
                "forks": item.get("forks_count", 0),
                "watchers": item.get("watchers_count", 0),
                "created_at": item.get("created_at", ""),
                "qualityScore": 0.90,
            })
        return resources

    # ── YouTube Fetching ───────────────────────────────────────────

    def _fetch_youtube(self, topic: str, max_results: int = 10) -> List[dict]:
        """Fetch videos from YouTube Data API v3 with retry."""
        if not self.youtube_api_key:
            return self._load_parquet_fallback("youtube", topic)

        search_query = f"{topic} course tutorial"
        search_url = (
            f"https://www.googleapis.com/youtube/v3/search"
            f"?part=snippet&q={search_query}&type=video"
            f"&maxResults={max_results}&order=viewCount"
            f"&key={self.youtube_api_key}"
        )

        search_data = self._request_with_retry(search_url)
        if not search_data:
            return self._load_parquet_fallback("youtube", topic)

        video_ids = [
            item["id"]["videoId"]
            for item in search_data.get("items", [])
            if item.get("id", {}).get("videoId")
        ]
        if not video_ids:
            return []

        stats_url = (
            f"https://www.googleapis.com/youtube/v3/videos"
            f"?part=snippet,statistics&id={','.join(video_ids)}"
            f"&key={self.youtube_api_key}"
        )
        stats_data = self._request_with_retry(stats_url)
        if not stats_data:
            return []

        resources = []
        for item in stats_data.get("items", []):
            snippet = item["snippet"]
            stats = item.get("statistics", {})
            resources.append({
                "title": snippet["title"],
                "description": (snippet.get("description") or "")[:500],
                "url": f"https://www.youtube.com/watch?v={item['id']}",
                "source": "youtube",
                "topic": topic,
                "tags": (snippet.get("tags") or [])[:5],
                "difficulty": "beginner",
                "author": snippet.get("channelTitle", ""),
                "views": int(stats.get("viewCount", 0)),
                "likes": int(stats.get("likeCount", 0)),
                "comments": int(stats.get("commentCount", 0)),
                "publish_date": snippet.get("publishedAt", ""),
                "qualityScore": 0.85,
            })
        return resources

    # ── Parquet I/O ────────────────────────────────────────────────

    def _save_parquet(self, resources: List[dict], path: str):
        """Save resources list to a Parquet file."""
        try:
            df = pd.DataFrame(resources)
            # Convert list columns to strings for parquet compatibility
            for col in df.columns:
                if df[col].apply(lambda x: isinstance(x, list)).any():
                    df[col] = df[col].apply(lambda x: json.dumps(x) if isinstance(x, list) else x)
            df.to_parquet(path, index=False)
        except Exception as e:
            print(f"⚠️ Failed to save parquet {path}: {e}")

    def _load_parquet(self, path: str) -> List[dict]:
        """Load resources from a Parquet file."""
        if not os.path.exists(path):
            return []
        try:
            df = pd.read_parquet(path)
            resources = df.to_dict(orient="records")
            # Re-parse JSON-encoded list columns
            for r in resources:
                if "tags" in r and isinstance(r["tags"], str):
                    try:
                        r["tags"] = json.loads(r["tags"])
                    except (json.JSONDecodeError, TypeError):
                        r["tags"] = []
            return resources
        except Exception as e:
            print(f"⚠️ Failed to load parquet {path}: {e}")
            return []

    def _load_parquet_fallback(self, source: str, topic: str) -> List[dict]:
        """Fallback: load from cached parquet when API fails."""
        topic_slug = topic.lower().replace(" ", "_")
        path = os.path.join(self.parquet_base, source, f"{topic_slug}.parquet")
        resources = self._load_parquet(path)
        if resources:
            print(f"ℹ️ Using cached parquet for {source}/{topic} ({len(resources)} resources)")
        return resources

    def _is_stale(self, path: str) -> bool:
        """Check if a parquet file is older than the refresh threshold."""
        if not os.path.exists(path):
            return True
        try:
            mtime = datetime.fromtimestamp(os.path.getmtime(path), tz=timezone.utc)
            age = datetime.now(timezone.utc) - mtime
            return age > timedelta(days=self.parquet_refresh_days)
        except Exception:
            return True

    # ── HTTP helpers ───────────────────────────────────────────────

    def _request_with_retry(
        self,
        url: str,
        headers: Optional[dict] = None,
        max_retries: int = 3,
    ) -> Optional[dict]:
        """GET request with exponential backoff retry."""
        for attempt in range(max_retries):
            try:
                resp = requests.get(url, headers=headers, timeout=10)
                if resp.status_code == 200:
                    return resp.json()
                elif resp.status_code == 403:
                    print(f"⚠️ Rate limited (403) on attempt {attempt + 1}")
                    break  # Don't retry rate limits
                else:
                    print(f"⚠️ HTTP {resp.status_code} on attempt {attempt + 1}")
            except requests.RequestException as e:
                print(f"⚠️ Request error on attempt {attempt + 1}: {e}")

            if attempt < max_retries - 1:
                wait = 2 ** attempt  # 1s, 2s, 4s
                time.sleep(wait)

        return None
