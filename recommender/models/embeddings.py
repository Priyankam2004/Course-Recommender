import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from typing import List, Optional


class TFIDFFallbackService:
    """FALLBACK: TF-IDF + cosine similarity semantic search.

    Used only when the primary VectorService (FAISS) is unavailable.
    Kept for backward compatibility and as a safety net."""


    def __init__(self):
        self.resources = []
        self.vectorizer = TfidfVectorizer(max_features=5000, stop_words='english')
        self.embeddings = None
        self.is_indexed = False

    def _build_text(self, resource: dict) -> str:
        """Build search text from resource fields."""
        parts = [
            resource.get("title", ""),
            resource.get("description", ""),
            resource.get("topic", ""),
            " ".join(resource.get("tags", [])),
            resource.get("author", ""),
            resource.get("difficulty", ""),
        ]
        return " ".join(parts)

    def index_resources(self, resources: List[dict]):
        """Index resources by computing TF-IDF embeddings."""
        self.resources = resources
        texts = [self._build_text(r) for r in resources]
        self.embeddings = self.vectorizer.fit_transform(texts)
        self.is_indexed = True

    def search(self, query: str, topic: Optional[str] = None, limit: int = 10) -> List[dict]:
        """Semantic search using cosine similarity on TF-IDF vectors."""
        if not self.is_indexed or len(self.resources) == 0:
            return []

        query_vec = self.vectorizer.transform([query])
        similarities = cosine_similarity(query_vec, self.embeddings).flatten()

        # Filter by topic if specified
        if topic:
            for i, r in enumerate(self.resources):
                if r.get("topic", "").lower() != topic.lower():
                    similarities[i] *= 0.3  # Penalize off-topic

        # Get top results
        top_indices = np.argsort(similarities)[::-1][:limit * 2]  # Get extra for filtering

        results = []
        for idx in top_indices:
            if len(results) >= limit:
                break
            score = float(similarities[idx])
            if score > 0.01:  # Minimum relevance threshold
                resource = {**self.resources[idx], "index": int(idx), "semantic_score": round(score, 4)}
                results.append(resource)

        return results

    def get_similar(self, resource_index: int, limit: int = 5) -> List[dict]:
        """Get similar resources by index."""
        if not self.is_indexed or resource_index >= len(self.resources):
            return []

        resource_vec = self.embeddings[resource_index]
        similarities = cosine_similarity(resource_vec, self.embeddings).flatten()
        similarities[resource_index] = -1  # Exclude self

        top_indices = np.argsort(similarities)[::-1][:limit]
        return [
            {**self.resources[i], "index": int(i), "similarity": round(float(similarities[i]), 4)}
            for i in top_indices
        ]

    def get_topics(self) -> List[dict]:
        """Get unique topics with counts."""
        topic_counts = {}
        for r in self.resources:
            topic = r.get("topic", "Other")
            topic_counts[topic] = topic_counts.get(topic, 0) + 1
        return [{"name": k, "count": v} for k, v in sorted(topic_counts.items())]
