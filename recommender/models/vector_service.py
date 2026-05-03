"""
Vector Service — ONNX Runtime + FAISS for semantic search.

Uses the HuggingFace all-MiniLM-L6-v2 model via ONNX Runtime instead
of SentenceTransformers/PyTorch.  This eliminates the ~530 MB torch
dependency while producing identical 384-dim embeddings.

Pipeline:
  text → tokenizer (HF tokenizers) → ONNX model → mean pooling → L2 norm → FAISS
"""

import os
import json
import numpy as np
import faiss
from typing import List, Optional, Dict

import onnxruntime as ort
from tokenizers import Tokenizer
from huggingface_hub import hf_hub_download


class VectorService:
    """Manages resource embeddings and FAISS-based vector search."""

    def __init__(
        self,
        model_name: str = "all-MiniLM-L6-v2",
        index_path: str = "data/faiss_index",
    ):
        self.model_name = model_name
        self.index_path = index_path
        os.makedirs(index_path, exist_ok=True)

        # Paths for persisted data
        self._index_file = os.path.join(index_path, "index.faiss")
        self._metadata_file = os.path.join(index_path, "metadata.json")

        # Load the ONNX embedding model + tokenizer
        print(f"🔄 Loading ONNX embedding model: {model_name}...")
        self._load_onnx_model(model_name)
        print(f"✅ ONNX model loaded — {self.dimension}-dim embeddings")

        # FAISS index (inner product on L2-normalized vectors = cosine sim)
        self.index: Optional[faiss.IndexFlatIP] = None

        # Parallel metadata: index position -> resource metadata
        self.metadata: List[dict] = []

        # Quick lookup: resource_id -> FAISS position
        self._id_to_pos: Dict[str, int] = {}

        # Try loading persisted index
        self._load_index()

    # ── ONNX Model Loading ─────────────────────────────────────────

    def _load_onnx_model(self, model_name: str):
        """Download and load the ONNX model + tokenizer from HuggingFace."""
        # Map short names to HF repo IDs
        repo_map = {
            "all-MiniLM-L6-v2": "sentence-transformers/all-MiniLM-L6-v2",
            "multi-qa-MiniLM-L6-cos-v1": "sentence-transformers/multi-qa-MiniLM-L6-cos-v1",
            "paraphrase-MiniLM-L6-v2": "sentence-transformers/paraphrase-MiniLM-L6-v2",
        }
        repo_id = repo_map.get(model_name, model_name)

        # Download ONNX model file
        onnx_path = hf_hub_download(
            repo_id=repo_id,
            filename="onnx/model.onnx",
        )

        # Download tokenizer
        tokenizer_path = hf_hub_download(
            repo_id=repo_id,
            filename="tokenizer.json",
        )

        # Initialize ONNX Runtime session (CPU only)
        sess_options = ort.SessionOptions()
        sess_options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        sess_options.intra_op_num_threads = 4

        self.session = ort.InferenceSession(
            onnx_path,
            sess_options=sess_options,
            providers=["CPUExecutionProvider"],
        )

        # Load tokenizer
        self.tokenizer = Tokenizer.from_file(tokenizer_path)
        self.tokenizer.enable_truncation(max_length=512)
        self.tokenizer.enable_padding(pad_id=0, pad_token="[PAD]", length=None)

        # Embedding dimension (all-MiniLM-L6-v2 = 384)
        self.dimension = 384

    # ── Encoding ───────────────────────────────────────────────────

    def _build_text(self, resource: dict) -> str:
        """Build a rich text representation for embedding."""
        parts = [
            resource.get("title", ""),
            resource.get("description", ""),
            resource.get("topic", ""),
            " ".join(resource.get("tags", [])),
            resource.get("author", ""),
            resource.get("difficulty", ""),
        ]
        return " ".join(p for p in parts if p)

    def _mean_pooling(self, token_embeddings: np.ndarray, attention_mask: np.ndarray) -> np.ndarray:
        """Apply mean pooling — take attention mask into account for averaging."""
        # Expand attention mask to match embedding dimension
        mask_expanded = np.expand_dims(attention_mask, axis=-1)  # (batch, seq_len, 1)
        mask_expanded = np.broadcast_to(mask_expanded, token_embeddings.shape)

        # Sum embeddings where mask is 1
        sum_embeddings = np.sum(token_embeddings * mask_expanded, axis=1)
        sum_mask = np.sum(mask_expanded, axis=1)
        sum_mask = np.clip(sum_mask, a_min=1e-9, a_max=None)

        return sum_embeddings / sum_mask

    def _normalize(self, embeddings: np.ndarray) -> np.ndarray:
        """L2 normalize embeddings."""
        norms = np.linalg.norm(embeddings, axis=1, keepdims=True)
        norms = np.clip(norms, a_min=1e-9, a_max=None)
        return embeddings / norms

    def encode(self, text: str) -> np.ndarray:
        """Encode a single text string into a normalized embedding vector."""
        return self.batch_encode([text])[0]

    def batch_encode(self, texts: List[str], batch_size: int = 32) -> np.ndarray:
        """Encode a list of texts in batches. Returns (N, dim) array."""
        all_embeddings = []

        for i in range(0, len(texts), batch_size):
            batch_texts = texts[i : i + batch_size]

            # Tokenize batch
            encoded = self.tokenizer.encode_batch(batch_texts)

            # Extract input arrays
            input_ids = np.array([e.ids for e in encoded], dtype=np.int64)
            attention_mask = np.array([e.attention_mask for e in encoded], dtype=np.int64)
            token_type_ids = np.zeros_like(input_ids, dtype=np.int64)

            # Run ONNX inference
            feeds = {
                "input_ids": input_ids,
                "attention_mask": attention_mask,
                "token_type_ids": token_type_ids,
            }

            # Get the model output names
            output_names = [o.name for o in self.session.get_outputs()]
            outputs = self.session.run(output_names, feeds)

            # The first output is the token embeddings (batch, seq_len, hidden_dim)
            token_embeddings = outputs[0]

            # Mean pooling + L2 normalization
            sentence_embeddings = self._mean_pooling(token_embeddings, attention_mask.astype(np.float32))
            sentence_embeddings = self._normalize(sentence_embeddings)

            all_embeddings.append(sentence_embeddings)

        return np.vstack(all_embeddings).astype(np.float32)

    # ── Indexing ───────────────────────────────────────────────────

    def index_resources(self, resources: List[dict]):
        """Build a new FAISS index from a list of resources (replaces existing)."""
        if not resources:
            return

        texts = [self._build_text(r) for r in resources]
        embeddings = self.batch_encode(texts)

        # Create new index
        self.index = faiss.IndexFlatIP(self.dimension)
        self.index.add(embeddings)

        # Store metadata
        self.metadata = []
        self._id_to_pos = {}
        for i, r in enumerate(resources):
            meta = {
                "resource_id": r.get("_id", ""),
                "title": r.get("title", ""),
                "topic": r.get("topic", ""),
                "source": r.get("source", ""),
                "url": r.get("url", ""),
            }
            self.metadata.append(meta)
            if meta["resource_id"]:
                self._id_to_pos[meta["resource_id"]] = i

        self.save_index()
        print(f"✅ Indexed {len(resources)} resources in FAISS ({self.dimension}-dim)")

    def add_resources(self, resources: List[dict]) -> int:
        """Incrementally add new resources to the existing index.
        Skips resources that are already indexed (by resource_id).
        Returns count of newly added resources."""
        if not resources:
            return 0

        # Filter out already-indexed resources
        new_resources = [
            r for r in resources
            if r.get("_id", "") and r["_id"] not in self._id_to_pos
        ]
        if not new_resources:
            return 0

        texts = [self._build_text(r) for r in new_resources]
        embeddings = self.batch_encode(texts)

        if self.index is None:
            self.index = faiss.IndexFlatIP(self.dimension)

        start_pos = self.index.ntotal
        self.index.add(embeddings)

        for i, r in enumerate(new_resources):
            meta = {
                "resource_id": r.get("_id", ""),
                "title": r.get("title", ""),
                "topic": r.get("topic", ""),
                "source": r.get("source", ""),
                "url": r.get("url", ""),
            }
            self.metadata.append(meta)
            if meta["resource_id"]:
                self._id_to_pos[meta["resource_id"]] = start_pos + i

        self.save_index()
        return len(new_resources)

    # ── Search ─────────────────────────────────────────────────────

    def search(
        self,
        query: str,
        top_k: int = 10,
        topic: Optional[str] = None,
    ) -> List[dict]:
        """Search for nearest resources by semantic similarity.

        Returns list of dicts with keys:
            resource_id, title, topic, source, url, semantic_score, faiss_position
        """
        if self.index is None or self.index.ntotal == 0:
            return []

        query_vec = self.encode(query).reshape(1, -1)

        # Retrieve more candidates to allow for topic filtering
        search_k = min(top_k * 3, self.index.ntotal)
        scores, indices = self.index.search(query_vec, search_k)

        results = []
        for score, idx in zip(scores[0], indices[0]):
            if idx < 0 or idx >= len(self.metadata):
                continue

            raw_score = float(score)
            if raw_score < 0.01:
                continue

            meta = self.metadata[idx]

            # Softer topic penalty (0.6 instead of old 0.3)
            effective_score = raw_score
            if topic and meta.get("topic", "").lower() != topic.lower():
                effective_score *= 0.6

            results.append({
                **meta,
                "semantic_score": round(effective_score, 4),
                "raw_semantic_score": round(raw_score, 4),
                "faiss_position": int(idx),
            })

        # Sort by effective score and trim
        results.sort(key=lambda x: -x["semantic_score"])
        return results[:top_k]

    def get_similar(self, resource_id: str, limit: int = 5) -> List[dict]:
        """Find resources similar to a given resource."""
        pos = self._id_to_pos.get(resource_id)
        if pos is None or self.index is None:
            return []

        # Retrieve the vector for this resource
        vec = self.index.reconstruct(pos).reshape(1, -1)
        search_k = min(limit + 1, self.index.ntotal)
        scores, indices = self.index.search(vec, search_k)

        results = []
        for score, idx in zip(scores[0], indices[0]):
            if idx == pos or idx < 0 or idx >= len(self.metadata):
                continue
            results.append({
                **self.metadata[idx],
                "similarity": round(float(score), 4),
            })
            if len(results) >= limit:
                break
        return results

    # ── Persistence ────────────────────────────────────────────────

    def save_index(self):
        """Persist FAISS index and metadata to disk."""
        if self.index is not None:
            faiss.write_index(self.index, self._index_file)
        with open(self._metadata_file, "w", encoding="utf-8") as f:
            json.dump(self.metadata, f, ensure_ascii=False)

    def _load_index(self):
        """Load FAISS index and metadata from disk."""
        if os.path.exists(self._index_file) and os.path.exists(self._metadata_file):
            try:
                self.index = faiss.read_index(self._index_file)
                with open(self._metadata_file, "r", encoding="utf-8") as f:
                    self.metadata = json.load(f)
                self._id_to_pos = {
                    m["resource_id"]: i
                    for i, m in enumerate(self.metadata)
                    if m.get("resource_id")
                }
                print(f"✅ Loaded FAISS index: {self.index.ntotal} vectors")
            except Exception as e:
                print(f"⚠️ Failed to load FAISS index: {e}")
                self.index = None
                self.metadata = []
                self._id_to_pos = {}
        else:
            print("ℹ️ No persisted FAISS index found — will build on first data load")

    # ── Info ───────────────────────────────────────────────────────

    @property
    def is_indexed(self) -> bool:
        return self.index is not None and self.index.ntotal > 0

    @property
    def total_vectors(self) -> int:
        return self.index.ntotal if self.index else 0
