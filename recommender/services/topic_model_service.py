"""
Topic Model Service — Per-topic ML ranking models.

Each topic gets its own lightweight ranking model that learns from
user interactions. The model predicts a ranking score given features:
    [semantic_score, cf_score, popularity, recency, user_topic_affinity]

Models are persisted as .pkl files in the trained_models/ directory.
"""

import os
import time
import numpy as np
import joblib
from datetime import datetime, timezone, timedelta
from typing import Optional, Dict, List

from sklearn.ensemble import GradientBoostingRegressor


class TopicModelService:
    """Manages per-topic ranking models."""

    def __init__(
        self,
        models_dir: str = "trained_models",
        retrain_days: int = 3,
        retrain_min_interactions: int = 50,
    ):
        self.models_dir = models_dir
        self.retrain_days = retrain_days
        self.retrain_min_interactions = retrain_min_interactions
        os.makedirs(models_dir, exist_ok=True)

        # Cache loaded models in memory
        self._models: Dict[str, GradientBoostingRegressor] = {}
        self._model_metadata: Dict[str, dict] = {}  # topic -> {trained_at, n_samples}

        self._load_all_models()

    # ── Public API ─────────────────────────────────────────────────

    def get_model(self, topic: str) -> Optional[GradientBoostingRegressor]:
        """Get the trained model for a topic, or None if not available."""
        slug = self._topic_slug(topic)
        return self._models.get(slug)

    def has_model(self, topic: str) -> bool:
        """Check if a trained model exists for the topic."""
        return self._topic_slug(topic) in self._models

    def predict(self, topic: str, features: np.ndarray) -> Optional[np.ndarray]:
        """Predict ranking scores using the topic model.

        Args:
            topic: Topic name
            features: (N, 5) array of [semantic, cf, popularity, recency, affinity]

        Returns:
            (N,) array of predicted scores, or None if no model exists.
        """
        model = self.get_model(topic)
        if model is None:
            return None

        try:
            return model.predict(features)
        except Exception as e:
            print(f"⚠️ Topic model prediction failed for '{topic}': {e}")
            return None

    def train_model(
        self,
        topic: str,
        features: np.ndarray,
        labels: np.ndarray,
    ) -> bool:
        """Train (or retrain) a ranking model for a topic.

        Args:
            topic: Topic name
            features: (N, 5) array of feature vectors
            labels: (N,) array of interaction weights (engagement signal)

        Returns:
            True if training succeeded.
        """
        if len(features) < 10:
            print(f"ℹ️ Not enough data to train model for '{topic}' ({len(features)} samples)")
            return False

        try:
            model = GradientBoostingRegressor(
                n_estimators=100,
                max_depth=3,
                learning_rate=0.1,
                subsample=0.8,
                random_state=42,
            )
            model.fit(features, labels)

            slug = self._topic_slug(topic)
            self._models[slug] = model

            metadata = {
                "trained_at": datetime.now(timezone.utc).isoformat(),
                "n_samples": len(features),
                "feature_importances": model.feature_importances_.tolist(),
            }
            self._model_metadata[slug] = metadata

            # Save to disk
            self._save_model(slug, model, metadata)
            print(f"✅ Trained topic model for '{topic}' with {len(features)} samples")
            return True

        except Exception as e:
            print(f"❌ Failed to train model for '{topic}': {e}")
            return False

    def should_retrain(self, topic: str, current_interaction_count: int) -> bool:
        """Check if a topic model should be retrained.

        Retrains if:
        - No model exists and we have enough data
        - Model is older than retrain_days
        - Significant new interactions since last training
        """
        slug = self._topic_slug(topic)
        meta = self._model_metadata.get(slug)

        if meta is None:
            # No model at all — train if we have enough data
            return current_interaction_count >= self.retrain_min_interactions

        # Check age
        try:
            trained_at = datetime.fromisoformat(meta["trained_at"])
            age = datetime.now(timezone.utc) - trained_at
            if age > timedelta(days=self.retrain_days):
                return True
        except (ValueError, KeyError):
            return True

        # Check if significantly more data than training set
        n_trained = meta.get("n_samples", 0)
        if current_interaction_count > n_trained * 1.5:
            return True

        return False

    def get_model_info(self, topic: str) -> Optional[dict]:
        """Get metadata about a topic's model."""
        slug = self._topic_slug(topic)
        meta = self._model_metadata.get(slug)
        if meta:
            return {"topic": topic, **meta, "has_model": True}
        return {"topic": topic, "has_model": False}

    def list_models(self) -> List[dict]:
        """List all trained topic models."""
        return [
            {"topic_slug": slug, **meta}
            for slug, meta in self._model_metadata.items()
        ]

    # ── Persistence ────────────────────────────────────────────────

    def _save_model(self, slug: str, model, metadata: dict):
        """Save model and metadata to disk."""
        model_path = os.path.join(self.models_dir, f"{slug}_model.pkl")
        meta_path = os.path.join(self.models_dir, f"{slug}_meta.json")
        joblib.dump(model, model_path)
        import json
        with open(meta_path, "w") as f:
            json.dump(metadata, f, indent=2)

    def _load_all_models(self):
        """Load all persisted models from disk."""
        if not os.path.exists(self.models_dir):
            return

        import json
        for fname in os.listdir(self.models_dir):
            if fname.endswith("_model.pkl"):
                slug = fname.replace("_model.pkl", "")
                model_path = os.path.join(self.models_dir, fname)
                meta_path = os.path.join(self.models_dir, f"{slug}_meta.json")
                try:
                    self._models[slug] = joblib.load(model_path)
                    if os.path.exists(meta_path):
                        with open(meta_path, "r") as f:
                            self._model_metadata[slug] = json.load(f)
                    else:
                        self._model_metadata[slug] = {}
                    print(f"✅ Loaded topic model: {slug}")
                except Exception as e:
                    print(f"⚠️ Failed to load model {slug}: {e}")

    # ── Helpers ────────────────────────────────────────────────────

    @staticmethod
    def _topic_slug(topic: str) -> str:
        return topic.lower().replace(" ", "_").replace("-", "_")
