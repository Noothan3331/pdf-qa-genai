"""
PDF Q&A System — Flask Application
Main server with routes for PDF upload, question answering, and serving the frontend.
"""

import os
import uuid
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS

from pdf_processor import extract_text, chunk_text
from vector_store import VectorStore
from gemini_client import get_embeddings, ask_question

app = Flask(__name__, static_folder="static", static_url_path="")
CORS(app)

# In-memory storage keyed by session ID
sessions: dict[str, dict] = {}


@app.route("/")
def index():
    return send_from_directory("static", "index.html")


@app.route("/upload", methods=["POST"])
def upload_pdf():
    """Handle PDF upload: extract text, chunk, embed, store vectors."""
    try:
        # Validate inputs
        if "pdf" not in request.files:
            return jsonify({"error": "No PDF file provided"}), 400
        
        api_key = request.form.get("api_key", "").strip()
        
        pdf_file = request.files["pdf"]
        if not pdf_file.filename.lower().endswith(".pdf"):
            return jsonify({"error": "File must be a PDF"}), 400
        
        # Read PDF bytes
        pdf_bytes = pdf_file.read()
        if len(pdf_bytes) == 0:
            return jsonify({"error": "PDF file is empty"}), 400
        
        # Extract text
        doc_data = extract_text(pdf_bytes)
        if not doc_data["text"].strip():
            return jsonify({"error": "Could not extract text from the PDF. It may be scanned/image-based."}), 400
        
        # Chunk the text
        chunks = chunk_text(doc_data["text"], chunk_size=500, overlap=50)
        if not chunks:
            return jsonify({"error": "PDF text is too short to process"}), 400
        
        # Generate embeddings
        embeddings = get_embeddings(chunks, api_key)
        
        # Store in vector store
        store = VectorStore()
        store.add(chunks, embeddings)
        
        # Create session
        session_id = str(uuid.uuid4())
        sessions[session_id] = {
            "store": store,
            "metadata": doc_data["metadata"],
            "num_pages": doc_data["num_pages"],
            "num_chunks": len(chunks),
            "word_count": doc_data["word_count"],
            "filename": pdf_file.filename,
        }
        
        return jsonify({
            "session_id": session_id,
            "filename": pdf_file.filename,
            "num_pages": doc_data["num_pages"],
            "num_chunks": len(chunks),
            "word_count": doc_data["word_count"],
            "metadata": doc_data["metadata"],
            "message": f"Successfully processed '{pdf_file.filename}' — {len(chunks)} chunks indexed."
        })
    
    except Exception as e:
        return jsonify({"error": f"Processing failed: {str(e)}"}), 500


@app.route("/ask", methods=["POST"])
def ask():
    """Handle a question: retrieve relevant chunks and generate answer."""
    try:
        data = request.get_json()
        if not data:
            return jsonify({"error": "No JSON data provided"}), 400
        
        question = data.get("question", "").strip()
        session_id = data.get("session_id", "").strip()
        api_key = data.get("api_key", "").strip()
        
        if not question:
            return jsonify({"error": "Question is required"}), 400
        if not session_id:
            return jsonify({"error": "Session ID is required. Please upload a PDF first."}), 400
        
        # Get session
        session = sessions.get(session_id)
        if not session:
            return jsonify({"error": "Session not found. Please re-upload the PDF."}), 404
        
        store: VectorStore = session["store"]
        
        # Embed the question
        question_embedding = get_embeddings([question], api_key)[0]
        
        # Retrieve top-5 relevant chunks
        results = store.search(question_embedding, top_k=5)
        
        if not results:
            return jsonify({"error": "No relevant content found in the document."}), 404
        
        # Generate answer with RAG context
        answer = ask_question(question, results, api_key)
        
        return jsonify({
            "answer": answer,
            "sources": [
                {"chunk_index": r["index"], "relevance_score": round(r["score"], 3)}
                for r in results
            ]
        })
    
    except Exception as e:
        return jsonify({"error": f"Failed to generate answer: {str(e)}"}), 500


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
