/**
 * Toast notification system.
 */
export function showToast(title, body = '', type = 'info', duration = 4000) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `
    <span style="font-size:18px">${icons[type] || '•'}</span>
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      ${body ? `<div class="toast-body">${body}</div>` : ''}
    </div>
    <span class="toast-close" onclick="this.parentElement.remove()">✕</span>
  `;
  container.appendChild(el);
  if (duration > 0) setTimeout(() => el.remove(), duration);
  return el;
}

export function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}

export function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function truncate(str, n = 80) {
  return str && str.length > n ? str.slice(0, n) + '…' : str;
}

export function fileIcon(type) {
  const icons = { pdf: '📄', pptx: '📊', ppt: '📊', docx: '📝', doc: '📝', txt: '📃' };
  return icons[type?.toLowerCase()] || '📎';
}

export function originBadge(origin) {
  const map = {
    'pyq-derived': ['origin-chip-pyq', '📚 PYQ'],
    'source-based': ['origin-chip-source', '📖 Source'],
    'ai-inferred': ['origin-chip-ai', '🤖 AI']
  };
  const [cls, label] = map[origin] || ['origin-chip-ai', '🤖 AI'];
  return `<span class="badge ${cls}">${label}</span>`;
}

export function diffBadge(diff) {
  const map = { easy: ['diff-chip-easy', 'Easy'], medium: ['diff-chip-medium', 'Medium'], hard: ['diff-chip-hard', 'Hard'] };
  const [cls, label] = map[diff] || ['', diff];
  return `<span class="badge ${cls}">${label}</span>`;
}

export function marksBadge(marks) {
  return `<span class="badge badge-marks">${marks}M</span>`;
}

export function importanceColor(imp) {
  return { critical: '#7c3aed', high: '#dc2626', medium: '#d97706', low: '#94a3b8' }[imp] || '#94a3b8';
}

export function cardTypeColor(type) {
  return {
    definition: '#3498db', formula: '#9b59b6', comparison: '#e67e22',
    concept: '#27ae60', steps: '#e74c3c', key_points: '#1abc9c', exam_qa: '#34495e'
  }[type] || '#64748b';
}

export function escapeHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str || ''));
  return div.innerHTML;
}

export function el(tag, attrs = {}, children = []) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'style') Object.assign(e.style, v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v);
  }
  for (const c of children) {
    if (typeof c === 'string') e.insertAdjacentHTML('beforeend', c);
    else if (c instanceof Node) e.appendChild(c);
  }
  return e;
}

export function qs(selector, root = document) { return root.querySelector(selector); }
export function qsa(selector, root = document) { return [...root.querySelectorAll(selector)]; }

export function showPage(pageId) {
  qsa('.page').forEach(p => p.classList.add('hidden'));
  const page = document.getElementById(pageId);
  if (page) { page.classList.remove('hidden'); page.classList.add('fade-in'); }
  qsa('.nav-item').forEach(n => n.classList.remove('active'));
  const navItem = document.querySelector(`.nav-item[data-page="${pageId}"]`);
  if (navItem) navItem.classList.add('active');
}

export function setLoading(el, loading, text = 'Loading...') {
  if (loading) {
    el.dataset.originalText = el.innerHTML;
    el.innerHTML = `<span class="spinner"></span> ${text}`;
    el.disabled = true;
  } else {
    el.innerHTML = el.dataset.originalText || el.innerHTML;
    el.disabled = false;
  }
}

export function confirmAction(msg) {
  return confirm(msg);
}

