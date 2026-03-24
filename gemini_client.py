"""
LLM Client Module (HuggingFace-powered)
- LOCAL embeddings using sentence-transformers (no API needed)
- Text generation using HuggingFace free Inference API (chat completions)
"""

import requests
from sentence_transformers import SentenceTransformer

_embedding_model = None

# HuggingFace chat completions endpoint (OpenAI-compatible)
HF_CHAT_URL = "https://router.huggingface.co/v1/chat/completions"

SYSTEM_PROMPT = (
    "You are a helpful document assistant. Answer questions ONLY based on the "
    "provided document sections. Rules:\n"
    "1) Only use information from the provided document sections to answer.\n"
    "2) If the answer is not found, say: I couldn't find that in the document.\n"
    "3) Reference which section(s) the information comes from.\n"
    "4) Be concise but thorough.\n"
    "5) If asked what the document is about, summarize based on available sections.\n"
    "6) Do NOT make up or hallucinate any information."
)


def _get_embedding_model():
    global _embedding_model
    if _embedding_model is None:
        print("Loading embedding model (first time only)...")
        _embedding_model = SentenceTransformer("all-MiniLM-L6-v2")
        print("Embedding model loaded!")
    return _embedding_model


def get_embeddings(texts, api_key=""):
    """Generate embeddings LOCALLY. No API calls needed."""
    model = _get_embedding_model()
    embeddings = model.encode(texts, show_progress_bar=False, normalize_embeddings=True)
    return embeddings.tolist()


def ask_question(question, context_chunks, api_key=""):
    """Ask a question using HuggingFace Inference API with RAG context."""
    # Build context
    context_parts = []
    for i, chunk_data in enumerate(context_chunks, 1):
        context_parts.append(f"[Section {i}]\n{chunk_data['chunk']}")
    context = "\n\n---\n\n".join(context_parts)

    user_msg = (
        f"Here are the relevant document sections:\n\n{context}\n\n"
        f"---\n\nQuestion: {question}\n\n"
        f"Answer based ONLY on the document sections above."
    )

    # HuggingFace router requires an API token
    if not api_key:
        raise Exception(
            "HuggingFace token is required. Click the gear icon in the header "
            "to add your free token from huggingface.co/settings/tokens"
        )

    if not api_key.startswith("hf_"):
        raise Exception(
            "That doesn't look like a HuggingFace token (should start with 'hf_'). "
            "Click the gear icon and enter your HuggingFace token. "
            "Get one free at huggingface.co/settings/tokens"
        )

    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}",
    }

    payload = {
        "model": "Qwen/Qwen2.5-7B-Instruct",
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_msg},
        ],
        "max_tokens": 1024,
        "temperature": 0.3,
        "stream": False,
    }

    response = requests.post(HF_CHAT_URL, headers=headers, json=payload, timeout=120)

    # Debug logging
    print(f"[HF API] Status: {response.status_code}")
    print(f"[HF API] Response: {response.text[:500]}")

    if response.status_code == 401 or response.status_code == 403:
        raise Exception(
            "Invalid HuggingFace token. Please check your token in settings. "
            "Get a free token at huggingface.co/settings/tokens"
        )
    if response.status_code == 503:
        raise Exception(
            "The AI model is loading (cold start). Please wait 30 seconds and try again."
        )
    if response.status_code == 429:
        raise Exception(
            "HuggingFace rate limit reached. Wait a moment and try again."
        )
    if response.status_code != 200:
        raise Exception(f"HuggingFace API error ({response.status_code}): {response.text[:200]}")

    data = response.json()
    return data["choices"][0]["message"]["content"]
