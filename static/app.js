/**
 * DocuMind — Frontend Application Logic
 * Handles PDF upload, chat, API key management, and UI interactions
 */

// ===== State =====
const state = {
    apiKey: localStorage.getItem('documind_api_key') || '',
    sessionId: null,
    isProcessing: false,
    isAsking: false,
    selectedFile: null,
};

// ===== DOM Elements =====
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const els = {
    // Screens
    uploadScreen: $('#upload-screen'),
    chatScreen: $('#chat-screen'),

    // Settings modal
    settingsModal: $('#settings-modal'),
    btnSettings: $('#btn-settings'),
    btnCloseSettings: $('#btn-close-settings'),
    apiKeyInput: $('#api-key-input'),
    btnToggleKey: $('#btn-toggle-key'),
    btnSaveKey: $('#btn-save-key'),

    // Upload
    dropzone: $('#dropzone'),
    fileInput: $('#file-input'),
    selectedFile: $('#selected-file'),
    fileName: $('#file-name'),
    btnRemoveFile: $('#btn-remove-file'),
    btnUpload: $('#btn-upload'),
    progressContainer: $('#progress-container'),
    progressFill: $('#progress-fill'),
    progressText: $('#progress-text'),

    // Chat
    messagesContainer: $('#messages-container'),
    questionInput: $('#question-input'),
    btnSend: $('#btn-send'),
    btnNewDoc: $('#btn-new-doc'),

    // Doc info
    docInfo: $('#doc-info'),
    infoFilename: $('#info-filename'),
    infoPages: $('#info-pages'),
    infoWords: $('#info-words'),
    infoChunks: $('#info-chunks'),
    infoTitle: $('#info-title'),
    infoTitleRow: $('#info-title-row'),
    infoAuthor: $('#info-author'),
    infoAuthorRow: $('#info-author-row'),
    btnCollapseInfo: $('#btn-collapse-info'),
};

// ===== Initialize =====
function init() {
    setupSettingsModal();
    setupFileUpload();
    setupChat();
    setupDocInfo();

    // Pre-fill API key if saved
    if (state.apiKey) {
        els.apiKeyInput.value = state.apiKey;
    }


}

// ===== Settings Modal =====
function setupSettingsModal() {
    els.btnSettings.addEventListener('click', openSettings);
    els.btnCloseSettings.addEventListener('click', closeSettings);
    els.settingsModal.addEventListener('click', (e) => {
        if (e.target === els.settingsModal) closeSettings();
    });

    els.btnToggleKey.addEventListener('click', () => {
        const input = els.apiKeyInput;
        if (input.type === 'password') {
            input.type = 'text';
        } else {
            input.type = 'password';
        }
    });

    els.btnSaveKey.addEventListener('click', () => {
        state.apiKey = els.apiKeyInput.value.trim();
        localStorage.setItem('documind_api_key', state.apiKey);
        closeSettings();
    });

    // Enter key to save
    els.apiKeyInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            els.btnSaveKey.click();
        }
    });
}

function openSettings() {
    els.settingsModal.classList.add('active');
    setTimeout(() => els.apiKeyInput.focus(), 300);
}

function closeSettings() {
    els.settingsModal.classList.remove('active');
}

// ===== File Upload =====
function setupFileUpload() {
    // Click to select
    els.dropzone.addEventListener('click', () => els.fileInput.click());

    // File selected
    els.fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            selectFile(e.target.files[0]);
        }
    });

    // Drag & drop
    els.dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        els.dropzone.classList.add('drag-over');
    });

    els.dropzone.addEventListener('dragleave', () => {
        els.dropzone.classList.remove('drag-over');
    });

    els.dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        els.dropzone.classList.remove('drag-over');
        const file = e.dataTransfer.files[0];
        if (file && file.type === 'application/pdf') {
            selectFile(file);
        }
    });

    // Remove file
    els.btnRemoveFile.addEventListener('click', () => {
        state.selectedFile = null;
        els.fileInput.value = '';
        els.selectedFile.style.display = 'none';
        els.dropzone.style.display = '';
        els.btnUpload.disabled = true;
    });

    // Upload button
    els.btnUpload.addEventListener('click', uploadPDF);

    // New document button
    els.btnNewDoc.addEventListener('click', () => {
        state.sessionId = null;
        state.selectedFile = null;
        els.fileInput.value = '';
        els.selectedFile.style.display = 'none';
        els.dropzone.style.display = '';
        els.btnUpload.disabled = true;
        els.chatScreen.style.display = 'none';
        els.uploadScreen.style.display = '';
        els.btnNewDoc.style.display = 'none';
        els.messagesContainer.innerHTML = '';
    });
}

function selectFile(file) {
    if (!file.name.toLowerCase().endsWith('.pdf')) {
        alert('Please select a PDF file.');
        return;
    }

    if (file.size > 50 * 1024 * 1024) {
        alert('File is too large. Maximum size is 50MB.');
        return;
    }

    state.selectedFile = file;
    els.fileName.textContent = file.name;
    els.selectedFile.style.display = 'flex';
    els.dropzone.style.display = 'none';
    els.btnUpload.disabled = false;
}

async function uploadPDF() {
    if (!state.selectedFile || state.isProcessing) return;

    if (!state.apiKey) {
        openSettings();
        return;
    }

    state.isProcessing = true;
    els.btnUpload.disabled = true;
    els.progressContainer.style.display = 'block';
    els.progressFill.style.width = '0%';

    // Animate progress (fake progress for UX)
    let progress = 0;
    const progressInterval = setInterval(() => {
        if (progress < 85) {
            progress += Math.random() * 8;
            progress = Math.min(progress, 85);
            els.progressFill.style.width = progress + '%';
        }

        // Update progress text
        if (progress < 20) {
            els.progressText.textContent = 'Reading PDF...';
        } else if (progress < 45) {
            els.progressText.textContent = 'Extracting text & chunking...';
        } else if (progress < 70) {
            els.progressText.textContent = 'Generating embeddings...';
        } else {
            els.progressText.textContent = 'Building vector index...';
        }
    }, 300);

    try {
        const formData = new FormData();
        formData.append('pdf', state.selectedFile);
        formData.append('api_key', state.apiKey);

        const response = await fetch('/upload', {
            method: 'POST',
            body: formData,
        });

        const data = await response.json();

        clearInterval(progressInterval);

        if (!response.ok) {
            throw new Error(data.error || 'Upload failed');
        }

        // Complete progress
        els.progressFill.style.width = '100%';
        els.progressText.textContent = 'Done! Switching to chat...';

        state.sessionId = data.session_id;

        // Update doc info
        updateDocInfo(data);

        // Switch to chat after brief delay
        setTimeout(() => {
            els.uploadScreen.style.display = 'none';
            els.chatScreen.style.display = '';
            els.btnNewDoc.style.display = '';
            els.questionInput.focus();
        }, 600);

    } catch (error) {
        clearInterval(progressInterval);
        els.progressFill.style.width = '0%';
        els.progressText.textContent = `❌ ${error.message}`;
        els.progressText.style.color = 'var(--error)';

        setTimeout(() => {
            els.progressContainer.style.display = 'none';
            els.progressText.style.color = '';
            els.btnUpload.disabled = false;
        }, 3000);
    } finally {
        state.isProcessing = false;
    }
}

// ===== Document Info =====
function setupDocInfo() {
    els.btnCollapseInfo.addEventListener('click', () => {
        els.docInfo.classList.toggle('collapsed');
    });

    // Suggestion chips
    $$('.suggestion-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
            const question = chip.dataset.question;
            els.questionInput.value = question;
            autoResizeTextarea(els.questionInput);
            els.btnSend.disabled = false;
            sendQuestion();
        });
    });
}

function updateDocInfo(data) {
    els.infoFilename.textContent = data.filename;
    els.infoPages.textContent = data.num_pages;
    els.infoWords.textContent = data.word_count.toLocaleString();
    els.infoChunks.textContent = data.num_chunks;

    if (data.metadata) {
        if (data.metadata.title) {
            els.infoTitle.textContent = data.metadata.title;
            els.infoTitleRow.style.display = 'flex';
        }
        if (data.metadata.author) {
            els.infoAuthor.textContent = data.metadata.author;
            els.infoAuthorRow.style.display = 'flex';
        }
    }
}

// ===== Chat =====
function setupChat() {
    // Auto-resize textarea
    els.questionInput.addEventListener('input', () => {
        autoResizeTextarea(els.questionInput);
        els.btnSend.disabled = els.questionInput.value.trim().length === 0;
    });

    // Send on Enter (Shift+Enter for newline)
    els.questionInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (!els.btnSend.disabled && !state.isAsking) {
                sendQuestion();
            }
        }
    });

    els.btnSend.addEventListener('click', () => {
        if (!state.isAsking) sendQuestion();
    });
}

function autoResizeTextarea(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + 'px';
}

async function sendQuestion() {
    const question = els.questionInput.value.trim();
    if (!question || state.isAsking) return;

    if (!state.apiKey) {
        openSettings();
        return;
    }

    if (!state.sessionId) {
        addMessage('Please upload a PDF first.', 'assistant', true);
        return;
    }

    // Add user message
    addMessage(question, 'user');

    // Clear input
    els.questionInput.value = '';
    autoResizeTextarea(els.questionInput);
    els.btnSend.disabled = true;

    // Add typing indicator
    const typingId = addTypingIndicator();

    state.isAsking = true;

    try {
        const response = await fetch('/ask', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                question: question,
                session_id: state.sessionId,
                api_key: state.apiKey,
            }),
        });

        const data = await response.json();

        // Remove typing indicator
        removeTypingIndicator(typingId);

        if (!response.ok) {
            throw new Error(data.error || 'Failed to get answer');
        }

        // Add assistant message
        addMessage(data.answer, 'assistant');

    } catch (error) {
        removeTypingIndicator(typingId);
        addMessage(`Error: ${error.message}`, 'assistant', true);
    } finally {
        state.isAsking = false;
    }
}

function addMessage(content, role, isError = false) {
    const msgDiv = document.createElement('div');
    msgDiv.className = `message ${role}-message${isError ? ' error-message' : ''}`;

    const avatarHTML = role === 'assistant'
        ? `<div class="message-avatar">
               <svg viewBox="0 0 32 32" width="28" height="28" fill="none">
                   <rect width="32" height="32" rx="8" fill="url(#av-grad)"/>
                   <path d="M10 8h8a2 2 0 012 2v12a2 2 0 01-2 2H10a2 2 0 01-2-2V10a2 2 0 012-2z" stroke="#fff" stroke-width="1.5"/>
                   <path d="M12 14h8M12 17h6" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>
                   <defs><linearGradient id="av-grad" x1="0" y1="0" x2="32" y2="32"><stop stop-color="#6C5CE7"/><stop offset="1" stop-color="#a855f7"/></linearGradient></defs>
               </svg>
           </div>`
        : `<div class="message-avatar">
               <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
           </div>`;

    const formattedContent = formatMarkdown(content);

    msgDiv.innerHTML = `
        ${avatarHTML}
        <div class="message-content">${formattedContent}</div>
    `;

    els.messagesContainer.appendChild(msgDiv);
    scrollToBottom();
}

function addTypingIndicator() {
    const id = 'typing-' + Date.now();
    const msgDiv = document.createElement('div');
    msgDiv.className = 'message assistant-message';
    msgDiv.id = id;
    msgDiv.innerHTML = `
        <div class="message-avatar">
            <svg viewBox="0 0 32 32" width="28" height="28" fill="none">
                <rect width="32" height="32" rx="8" fill="url(#av-grad)"/>
                <path d="M10 8h8a2 2 0 012 2v12a2 2 0 01-2 2H10a2 2 0 01-2-2V10a2 2 0 012-2z" stroke="#fff" stroke-width="1.5"/>
                <path d="M12 14h8M12 17h6" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>
                <defs><linearGradient id="av-grad" x1="0" y1="0" x2="32" y2="32"><stop stop-color="#6C5CE7"/><stop offset="1" stop-color="#a855f7"/></linearGradient></defs>
            </svg>
        </div>
        <div class="message-content">
            <div class="typing-indicator">
                <span></span><span></span><span></span>
            </div>
        </div>
    `;
    els.messagesContainer.appendChild(msgDiv);
    scrollToBottom();
    return id;
}

function removeTypingIndicator(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
}

function scrollToBottom() {
    requestAnimationFrame(() => {
        els.messagesContainer.scrollTop = els.messagesContainer.scrollHeight;
    });
}

// ===== Markdown Formatting (basic) =====
function formatMarkdown(text) {
    if (!text) return '';

    let html = text
        // Escape HTML
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        // Headers
        .replace(/^### (.+)$/gm, '<h3>$1</h3>')
        .replace(/^## (.+)$/gm, '<h2>$1</h2>')
        .replace(/^# (.+)$/gm, '<h1>$1</h1>')
        // Bold
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        // Italic
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        // Inline code
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        // Unordered lists
        .replace(/^[\-\*] (.+)$/gm, '<li>$1</li>')
        // Ordered lists
        .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
        // Line breaks to paragraphs
        .replace(/\n\n+/g, '</p><p>')
        .replace(/\n/g, '<br>');

    // Wrap list items
    html = html.replace(/((?:<li>.+<\/li>\s*(?:<br>)?)+)/g, '<ul>$1</ul>');

    return `<p>${html}</p>`;
}

// ===== Utilities =====
function shakeElement(el) {
    el.style.animation = 'none';
    el.offsetHeight; // reflow
    el.style.animation = 'shake 0.4s ease';
    setTimeout(() => { el.style.animation = ''; }, 400);
}

// Add shake animation
const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
    @keyframes shake {
        0%, 100% { transform: translateX(0); }
        20% { transform: translateX(-6px); }
        40% { transform: translateX(6px); }
        60% { transform: translateX(-4px); }
        80% { transform: translateX(4px); }
    }
`;
document.head.appendChild(shakeStyle);

// ===== Boot =====
document.addEventListener('DOMContentLoaded', init);
