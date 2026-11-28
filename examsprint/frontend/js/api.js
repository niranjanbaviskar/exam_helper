/**
 * ExamSprint API Client
 * All fetch-based communication with the backend.
 */

const API_BASE = 'http://localhost:8000/api';

async function apiFetch(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options
  });
  if (!res.ok) {
    let err;
    try { err = await res.json(); } catch { err = { detail: res.statusText }; }
    throw new Error(err.detail || err.message || `API error ${res.status}`);
  }
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) return res.json();
  if (ct.includes('text/html')) return res.text();
  return res.blob();
}

// ─── Preparations ─────────────────────────────────────────────────────────────
export const api = {
  health: () => apiFetch('/health'),

  // Preparations
  createPreparation: (data) => apiFetch('/preparations', { method: 'POST', body: JSON.stringify(data) }),
  listPreparations: () => apiFetch('/preparations'),
  getPreparation: (id) => apiFetch(`/preparations/${id}`),
  updatePreparation: (id, data) => apiFetch(`/preparations/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deletePreparation: (id) => apiFetch(`/preparations/${id}`, { method: 'DELETE' }),

  // Chapters
  listChapters: (prepId) => apiFetch(`/preparations/${prepId}/chapters`),
  getChapter: (id) => apiFetch(`/chapters/${id}`),
  updateChapter: (id, data) => apiFetch(`/chapters/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteChapter: (id) => apiFetch(`/chapters/${id}`, { method: 'DELETE' }),
  getChapterTopics: (id) => apiFetch(`/chapters/${id}/topics`),

  // Documents
  uploadDocuments: (chapterId, category, files) => {
    const fd = new FormData();
    fd.append('source_category', category);
    for (const f of files) fd.append('files', f);
    return fetch(`${API_BASE}/chapters/${chapterId}/documents`, { method: 'POST', body: fd }).then(async res => {
      if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.detail || 'Upload failed'); }
      return res.json();
    });
  },
  listDocuments: (chapterId) => apiFetch(`/chapters/${chapterId}/documents`),
  deleteDocument: (id) => apiFetch(`/documents/${id}`, { method: 'DELETE' }),

  // Generation
  generateChapter: (chapterId) => apiFetch(`/chapters/${chapterId}/generate`, { method: 'POST', body: JSON.stringify({ generate_micro_notes: true }) }),
  generateAll: (prepId) => apiFetch(`/preparations/${prepId}/generate-all`, { method: 'POST', body: JSON.stringify({ generate_micro_notes: true }) }),
  getJob: (jobId) => apiFetch(`/jobs/${jobId}`),
  getChapterResults: (chapterId) => apiFetch(`/chapters/${chapterId}/results`),
  getPreparationQuestions: (prepId, filters = {}) => {
    const params = new URLSearchParams(Object.fromEntries(Object.entries(filters).filter(([,v]) => v)));
    return apiFetch(`/preparations/${prepId}/questions${params.toString() ? '?' + params : ''}`);
  },

  // Questions
  updateQuestion: (id, data) => apiFetch(`/questions/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteQuestion: (id) => apiFetch(`/questions/${id}`, { method: 'DELETE' }),
  regenerateQuestion: (id) => apiFetch(`/questions/${id}/regenerate`, { method: 'POST' }),

  // Micro notes
  getMicroNotes: (chapterId) => apiFetch(`/chapters/${chapterId}/micro-notes`),
  updateMicroNote: (id, data) => apiFetch(`/micro-notes/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteMicroNote: (id) => apiFetch(`/micro-notes/${id}`, { method: 'DELETE' }),

  // Exports
  exportPreview: (prepId, type = 'qa', cpp = 9) =>
    apiFetch(`/preparations/${prepId}/export-preview?export_type=${type}&cards_per_page=${cpp}`),
  exportQuestions: (data) => fetch(`${API_BASE}/exports/questions`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  }),
  exportMicroNotes: (data) => fetch(`${API_BASE}/exports/micro-notes`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  }),

  // SSE
  subscribeToJob: (jobId, onEvent, onDone) => {
    const es = new EventSource(`${API_BASE}/jobs/${jobId}/events`);
    es.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        onEvent(data);
        if (['complete', 'failed', 'stream_end'].includes(data.status)) {
          es.close(); onDone(data);
        }
      } catch {}
    };
    es.onerror = () => { es.close(); onDone({ status: 'error' }); };
    return es;
  }
};

