"""
LightFM Collaborative Filter — Hybrid Matrix Factorization.

Replaces the handwritten user-user cosine similarity CF with LightFM's
hybrid matrix factorization model.  Key advantages:

  - WARP loss optimises directly for top-of-list ranking
  - Item features (topic, source, tags) solve the cold-start problem
    for new courses with zero interactions
  - O(interactions × negative_samples) training — scales to millions
  - scipy sparse matrices keep memory lean

Interface is intentionally compatible with the old CollaborativeFilter
so HybridRanker can switch with a single-line change.
"""

import os
import threading
import numpy as np
import joblib
from collections import defaultdict
from typing import List, Dict, Optional, Tuple

from lightfm import LightFM
from lightfm.data import Dataset
from scipy.sparse import coo_matrix


class LightFMFilter:
    """LightFM-based collaborative filter with item-feature hybrid support."""

    # ── Configuration ──────────────────────────────────────────────
    N_COMPONENTS = 64       # Dimensionality of user/item latent factors
    LOSS = "warp"           # Weighted Approximate-Rank Pairwise
    LEARNING_RATE = 0.05
    EPOCHS = 30
    NUM_THREADS = 4
    MODEL_PATH = "trained_models/lightfm_model.pkl"
    DATASET_PATH = "trained_models/lightfm_dataset.pkl"

    def __init__(self, models_dir: str = "trained_models"):
        self.models_dir = models_dir
        os.makedirs(models_dir, exist_ok=True)

        self.MODEL_PATH = os.path.join(models_dir, "lightfm_model.pkl")
        self.DATASET_PATH = os.path.join(models_dir, "lightfm_dataset.pkl")

        self._lock = threading.Lock()

        # Core LightFM objects
        self.model: Optional[LightFM] = None
        self.dataset: Optional[Dataset] = None
        self.interaction_matrix: Optional[coo_matrix] = None
        self.item_feature_matrix = None

        # ID mappings (string ID ↔ integer index)
        self.user_id_map: Dict[str, int] = {}
        self.user_id_reverse: Dict[int, str] = {}
        self.item_id_map: Dict[str, int] = {}
        self.item_id_reverse: Dict[int, str] = {}
        self.feature_name_map: Dict[str, int] = {}

        # Popularity fallback (for cold-start users)
        self.item_popularity: Dict[str, float] = defaultdict(float)

        # Pending interactions (buffered between full retrains)
        self._pending_interactions: List[dict] = []

        self.is_trained = False

        # Try loading a previously saved model
        self._load_model()

    # ── Public API (same contract as old CollaborativeFilter) ──────

    def load_from_storage(self, storage):
        """Load all interactions from the storage backend and train.

        Called once on startup from HybridRanker.load_cf_from_storage().
        """
        interactions = storage.get_all_interactions()
        all_resources = storage.get_all_resources()

        if not interactions or not all_resources:
            print("ℹ️  LightFM: No data to train on yet")
            return

        success = self._build_and_train(interactions, all_resources)
        if success:
            self._save_model()
        print(
            f"✅ LightFM loaded {len(interactions)} interactions, "
            f"{len(all_resources)} resources, "
            f"trained={self.is_trained}"
        )

    def record_interaction(
        self, user_id: str, resource_id: str, weight: float = 1.0
    ):
        """Buffer a new interaction.  Actual re-fit happens on train()."""
        self.item_popularity[resource_id] += weight
        self._pending_interactions.append(
            {"user_id": user_id, "resource_id": resource_id, "weight": weight}
        )

    def train(self, storage=None) -> bool:
        """Full retrain from storage data.

        If `storage` is provided, pulls fresh data.  Otherwise attempts
        incremental fit_partial with pending interactions.
        """
        if storage is not None:
            interactions = storage.get_all_interactions()
            all_resources = storage.get_all_resources()
            success = self._build_and_train(interactions, all_resources)
            if success:
                self._save_model()
            return success

        # Incremental partial fit (if model already exists)
        if self.model is not None and self._pending_interactions:
            return self._partial_fit()

        return False

    def predict(
        self,
        user_id: str,
        num_items: int,
        candidate_ids: Optional[List[str]] = None,
    ) -> List[Tuple[str, float]]:
        """Predict scores for candidate items for a given user.

        Returns list of (resource_id, score) tuples — same format as the
        old CollaborativeFilter.predict() for drop-in compatibility.
        """
        # ── Fallback: popularity if model isn't trained or user unknown ──
        if not self.is_trained or self.model is None:
            return self._popularity_fallback(num_items, candidate_ids)

        if user_id not in self.user_id_map:
            # Unknown user — can only score via item features / popularity
            return self._popularity_fallback(num_items, candidate_ids)

        user_idx = self.user_id_map[user_id]

        # Resolve candidate item indices
        if candidate_ids is not None:
            valid_pairs = [
                (rid, self.item_id_map[rid])
                for rid in candidate_ids
                if rid in self.item_id_map
            ]
        else:
            valid_pairs = list(self.item_id_map.items())

        if not valid_pairs:
            return self._popularity_fallback(num_items, candidate_ids)

        resource_ids = [p[0] for p in valid_pairs]
        item_indices = np.array([p[1] for p in valid_pairs], dtype=np.int32)
        user_indices = np.full_like(item_indices, user_idx)

        try:
            scores = self.model.predict(
                user_ids=user_indices,
                item_ids=item_indices,
                item_features=self.item_feature_matrix,
                num_threads=self.NUM_THREADS,
            )
        except Exception as e:
            print(f"⚠️  LightFM predict error: {e}")
            return self._popularity_fallback(num_items, candidate_ids)

        # Pair up and sort descending
        scored = list(zip(resource_ids, scores.tolist()))
        scored.sort(key=lambda x: -x[1])
        return scored[:num_items]

    @property
    def has_data(self) -> bool:
        """Whether the model has been trained at all."""
        return self.is_trained

    # ── Core Training Logic ────────────────────────────────────────

    def _build_and_train(
        self, interactions: List[dict], resources: List[dict]
    ) -> bool:
        """Build the LightFM dataset from scratch and train the model."""
        if len(interactions) < 2:
            print("ℹ️  LightFM: Need at least 2 interactions to train")
            return False

        with self._lock:
            try:
                # ── 1. Collect unique IDs and features ──
                all_user_ids = list(
                    {ix["user_id"] for ix in interactions if ix.get("user_id")}
                )
                all_item_ids = list(
                    {r["_id"] for r in resources if r.get("_id")}
                )
                all_features = self._extract_all_feature_names(resources)

                if not all_user_ids or not all_item_ids:
                    return False

                # ── 2. Fit the LightFM Dataset (creates ID ↔ index maps) ──
                dataset = Dataset()
                dataset.fit(
                    users=all_user_ids,
                    items=all_item_ids,
                    item_features=all_features,
                )

                # ── 3. Build interaction matrix ──
                interaction_tuples = []
                for ix in interactions:
                    uid = ix.get("user_id", "")
                    rid = ix.get("resource_id", "")
                    w = ix.get("weight", 1.0)
                    if uid in set(all_user_ids) and rid in set(all_item_ids):
                        interaction_tuples.append((uid, rid, w))

                if not interaction_tuples:
                    return False

                (interaction_matrix, _weights) = dataset.build_interactions(
                    interaction_tuples
                )

                # ── 4. Build item feature matrix ──
                item_feature_tuples = []
                for r in resources:
                    rid = r.get("_id", "")
                    if not rid:
                        continue
                    features = self._extract_resource_features(r)
                    if features:
                        item_feature_tuples.append((rid, features))

                item_feature_matrix = None
                if item_feature_tuples:
                    item_feature_matrix = dataset.build_item_features(
                        item_feature_tuples, normalize=True
                    )

                # ── 5. Build popularity index ──
                self.item_popularity.clear()
                for ix in interactions:
                    rid = ix.get("resource_id", "")
                    w = ix.get("weight", 1.0)
                    if rid:
                        self.item_popularity[rid] += w

                # ── 6. Train the model ──
                model = LightFM(
                    no_components=self.N_COMPONENTS,
                    loss=self.LOSS,
                    learning_rate=self.LEARNING_RATE,
                    random_state=42,
                )
                model.fit(
                    interactions=interaction_matrix,
                    item_features=item_feature_matrix,
                    epochs=self.EPOCHS,
                    num_threads=self.NUM_THREADS,
                    verbose=False,
                )

                # ── 7. Store everything ──
                self.model = model
                self.dataset = dataset
                self.interaction_matrix = interaction_matrix
                self.item_feature_matrix = item_feature_matrix

                # Extract ID maps from dataset
                mappings = dataset.mapping()
                self.user_id_map = mappings[0]       # {str_id: int_idx}
                self.item_id_map = mappings[2]        # {str_id: int_idx}
                self.feature_name_map = mappings[3]   # {feature_name: int_idx}

                # Build reverse maps
                self.user_id_reverse = {v: k for k, v in self.user_id_map.items()}
                self.item_id_reverse = {v: k for k, v in self.item_id_map.items()}

                self._pending_interactions.clear()
                self.is_trained = True

                n_users = len(self.user_id_map)
                n_items = len(self.item_id_map)
                n_features = len(self.feature_name_map)
                print(
                    f"✅ LightFM trained: {n_users} users, {n_items} items, "
                    f"{n_features} features, {len(interaction_tuples)} interactions"
                )
                return True

            except Exception as e:
                print(f"❌ LightFM training failed: {e}")
                import traceback
                traceback.print_exc()
                return False

    def _partial_fit(self) -> bool:
        """Incremental fit with buffered pending interactions."""
        if self.model is None or self.dataset is None:
            return False

        with self._lock:
            try:
                # Re-build interaction tuples including pending
                new_tuples = []
                for ix in self._pending_interactions:
                    uid = ix.get("user_id", "")
                    rid = ix.get("resource_id", "")
                    w = ix.get("weight", 1.0)
                    if uid in self.user_id_map and rid in self.item_id_map:
                        new_tuples.append((uid, rid, w))

                if not new_tuples:
                    return False

                # Build a small interaction matrix for partial fit
                (partial_matrix, _) = self.dataset.build_interactions(new_tuples)

                self.model.fit_partial(
                    interactions=partial_matrix,
                    item_features=self.item_feature_matrix,
                    epochs=10,
                    num_threads=self.NUM_THREADS,
                    verbose=False,
                )

                self._pending_interactions.clear()
                self._save_model()
                print(f"✅ LightFM partial fit: {len(new_tuples)} new interactions")
                return True

            except Exception as e:
                print(f"⚠️  LightFM partial fit failed: {e}")
                return False

    # ── Feature Extraction ─────────────────────────────────────────

    @staticmethod
    def _extract_resource_features(resource: dict) -> List[str]:
        """Extract item features from a resource dict.

        Used to build the item-feature matrix.  Each feature is a string
        that LightFM treats as a binary indicator.
        """
        features = []
        topic = resource.get("topic", "")
        if topic:
            features.append(f"topic:{topic.lower()}")

        source = resource.get("source", "")
        if source:
            features.append(f"source:{source.lower()}")

        for tag in resource.get("tags", []):
            if tag:
                features.append(f"tag:{tag.lower()}")

        # Language feature (for GitHub repos)
        lang = resource.get("language", "")
        if lang:
            features.append(f"lang:{lang.lower()}")

        return features

    @staticmethod
    def _extract_all_feature_names(resources: List[dict]) -> List[str]:
        """Collect every unique feature name across all resources."""
        feature_set = set()
        for r in resources:
            for f in LightFMFilter._extract_resource_features(r):
                feature_set.add(f)
        return sorted(feature_set)

    # ── Persistence ────────────────────────────────────────────────

    def _save_model(self):
        """Persist the trained model and dataset to disk."""
        if self.model is None:
            return
        try:
            joblib.dump(
                {
                    "model": self.model,
                    "dataset": self.dataset,
                    "item_feature_matrix": self.item_feature_matrix,
                    "user_id_map": dict(self.user_id_map),
                    "item_id_map": dict(self.item_id_map),
                    "feature_name_map": dict(self.feature_name_map),
                    "item_popularity": dict(self.item_popularity),
                },
                self.MODEL_PATH,
            )
            print(f"✅ LightFM model saved to {self.MODEL_PATH}")
        except Exception as e:
            print(f"⚠️  Failed to save LightFM model: {e}")

    def _load_model(self):
        """Load a previously saved model from disk."""
        if not os.path.exists(self.MODEL_PATH):
            return

        try:
            data = joblib.load(self.MODEL_PATH)
            self.model = data["model"]
            self.dataset = data["dataset"]
            self.item_feature_matrix = data.get("item_feature_matrix")
            self.user_id_map = data.get("user_id_map", {})
            self.item_id_map = data.get("item_id_map", {})
            self.feature_name_map = data.get("feature_name_map", {})
            self.item_popularity = defaultdict(float, data.get("item_popularity", {}))

            self.user_id_reverse = {v: k for k, v in self.user_id_map.items()}
            self.item_id_reverse = {v: k for k, v in self.item_id_map.items()}

            self.is_trained = True
            print(
                f"✅ LightFM model loaded: {len(self.user_id_map)} users, "
                f"{len(self.item_id_map)} items"
            )
        except Exception as e:
            print(f"⚠️  Failed to load LightFM model: {e}")

    # ── Fallback ───────────────────────────────────────────────────

    def _popularity_fallback(
        self, num_items: int, candidate_ids: Optional[List[str]]
    ) -> List[Tuple[str, float]]:
        """Fallback ranking using item popularity for cold-start users."""
        if candidate_ids is not None:
            items = [
                (rid, self.item_popularity.get(rid, 0.0))
                for rid in candidate_ids
            ]
        else:
            items = list(self.item_popularity.items())

        items.sort(key=lambda x: -x[1])
        return items[:num_items]

    # ── Diagnostics ────────────────────────────────────────────────

    def get_stats(self) -> dict:
        """Return diagnostic info about the model state."""
        return {
            "is_trained": self.is_trained,
            "n_users": len(self.user_id_map),
            "n_items": len(self.item_id_map),
            "n_features": len(self.feature_name_map),
            "n_pending": len(self._pending_interactions),
            "model_path": self.MODEL_PATH,
            "model_exists_on_disk": os.path.exists(self.MODEL_PATH),
        }
