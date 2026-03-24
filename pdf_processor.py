"""
PDF Processing Module
- Extracts text from PDF files using PyMuPDF
- Chunks text into overlapping segments for RAG retrieval
"""

import fitz  # PyMuPDF


def extract_text(pdf_bytes: bytes) -> dict:
    """
    Extract text and metadata from PDF bytes.
    Returns dict with 'text', 'num_pages', 'metadata'.
    """
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    
    pages_text = []
    for page_num in range(len(doc)):
        page = doc[page_num]
        text = page.get_text("text")
        if text.strip():
            pages_text.append(text)
    
    full_text = "\n\n".join(pages_text)
    
    metadata = doc.metadata or {}
    
    result = {
        "text": full_text,
        "num_pages": len(doc),
        "metadata": {
            "title": metadata.get("title", ""),
            "author": metadata.get("author", ""),
            "subject": metadata.get("subject", ""),
            "creator": metadata.get("creator", ""),
        },
        "char_count": len(full_text),
        "word_count": len(full_text.split()),
    }
    
    doc.close()
    return result


def chunk_text(text: str, chunk_size: int = 500, overlap: int = 50) -> list[str]:
    """
    Split text into overlapping chunks by word count.
    
    Args:
        text: Full document text
        chunk_size: Number of words per chunk
        overlap: Number of overlapping words between consecutive chunks
    
    Returns:
        List of text chunks
    """
    words = text.split()
    
    if len(words) <= chunk_size:
        return [text.strip()] if text.strip() else []
    
    chunks = []
    start = 0
    
    while start < len(words):
        end = start + chunk_size
        chunk = " ".join(words[start:end])
        
        if chunk.strip():
            chunks.append(chunk.strip())
        
        if end >= len(words):
            break
        
        start += chunk_size - overlap
    
    return chunks
