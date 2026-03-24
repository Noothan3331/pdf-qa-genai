"""
Vector Store Module
- In-memory vector store using NumPy
- Cosine similarity search for chunk retrieval
"""

import numpy as np


class VectorStore:
    """In-memory vector store with cosine similarity search."""
    
    def __init__(self):
        self.chunks: list[str] = []
        self.embeddings: np.ndarray | None = None
    
    def add(self, chunks: list[str], embeddings: list[list[float]]) -> None:
        """
        Add text chunks and their embeddings to the store.
        
        Args:
            chunks: List of text chunks
            embeddings: List of embedding vectors (one per chunk)
        """
        self.chunks = chunks
        self.embeddings = np.array(embeddings, dtype=np.float32)
        
        # Normalize embeddings for faster cosine similarity
        norms = np.linalg.norm(self.embeddings, axis=1, keepdims=True)
        norms = np.where(norms == 0, 1, norms)  # avoid division by zero
        self.embeddings = self.embeddings / norms
    
    def search(self, query_embedding: list[float], top_k: int = 5) -> list[dict]:
        """
        Find the most similar chunks to the query embedding.
        
        Args:
            query_embedding: Embedding vector for the query
            top_k: Number of top results to return
        
        Returns:
            List of dicts with 'chunk', 'score', 'index'
        """
        if self.embeddings is None or len(self.chunks) == 0:
            return []
        
        # Normalize query
        query = np.array(query_embedding, dtype=np.float32)
        query_norm = np.linalg.norm(query)
        if query_norm > 0:
            query = query / query_norm
        
        # Cosine similarity (embeddings already normalized)
        similarities = self.embeddings @ query
        
        # Get top-k indices
        top_k = min(top_k, len(self.chunks))
        top_indices = np.argsort(similarities)[::-1][:top_k]
        
        results = []
        for idx in top_indices:
            results.append({
                "chunk": self.chunks[idx],
                "score": float(similarities[idx]),
                "index": int(idx),
            })
        
        return results
    
    def clear(self) -> None:
        """Reset the store for a new document."""
        self.chunks = []
        self.embeddings = None
    
    @property
    def is_empty(self) -> bool:
        return len(self.chunks) == 0
    
    @property
    def size(self) -> int:
        return len(self.chunks)
