/**
 * Dashboard page - shows all preparations.
 */
import { api } from '../api.js';
import { state, setState } from '../state.js';
import { showToast, formatDate, truncate, qs, qsa } from '../utils.js';

export async function renderDashboard() {
  const container = qs('#page-dashboard');
  if (!container) return;
  
  container.innerHTML = `
    <div class="topbar">
      <div class="flex items-center gap-3">
        <button class="btn btn-ghost btn-icon menu-toggle" id="menu-toggle">☰</button>
        <span class="topbar-title">📚 ExamSprint</span>
      </div>
      <div class="topbar-actions">
        <button class="btn btn-ghost btn-sm" id="btn-back-home" title="Return to Landing Page">← Home</button>
        <button class="btn btn-primary" id="btn-new-prep">+ New Preparation</button>
      </div>
    </div>
    <div class="page-content">
      <div class="dashboard-hero">
        <h1>📚 ExamSprint</h1>
        <p>AI-powered exam preparation — from study material to question bank and printable revision cards.</p>
        <button class="btn btn-xl" style="background:white;color:var(--color-primary)" id="hero-new-prep">
          🚀 Create Preparation
        </button>
      </div>
      <div class="flex items-center justify-between mb-5">
        <h2 style="font-size:var(--text-xl)">My Preparations</h2>
        <span id="prep-count" class="badge badge-muted"></span>
      </div>
      <div id="preparations-list">
        <div class="loading-spinner"><div class="spinner-lg"></div></div>
      </div>
    </div>
  `;
  
  qs('#btn-back-home')?.addEventListener('click', () => window.navigate('landing'));
  qs('#btn-new-prep')?.addEventListener('click', () => window.navigate('wizard'));
  qs('#hero-new-prep')?.addEventListener('click', () => window.navigate('wizard'));
  qs('#menu-toggle')?.addEventListener('click', () => qs('.sidebar')?.classList.toggle('open'));
  
  // Load preparations
  try {
    const preps = await api.listPreparations();
    setState({ preparations: preps });
    renderPrepList(preps);
  } catch (e) {
    qs('#preparations-list').innerHTML = `
      <div class="alert alert-danger">
        <div>Failed to load preparations: ${e.message}</div>
      </div>`;
  }
}

function renderPrepList(preps) {
  const list = qs('#preparations-list');
  const count = qs('#prep-count');
  if (count) count.textContent = `${preps.length} preparation${preps.length !== 1 ? 's' : ''}`;
  
  if (!preps.length) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📖</div>
        <div class="empty-state-title">No preparations yet</div>
        <div class="empty-state-desc">Create your first exam preparation to get started. Upload your study materials and let AI generate your question bank.</div>
        <button class="btn btn-primary btn-lg mt-4" onclick="navigate('wizard')">Create First Preparation</button>
      </div>`;
    return;
  }
  
  const statusBadge = {
    draft: '<span class="badge badge-muted">Draft</span>',
    complete: '<span class="badge badge-success">Complete</span>',
    generating: '<span class="badge badge-primary">Generating</span>',
    failed: '<span class="badge badge-danger">Failed</span>'
  };
  
  list.innerHTML = `<div class="grid-auto">
    ${preps.map(p => `
      <div class="prep-card fade-in" data-id="${p.id}">
        <div class="flex items-start justify-between">
          <div>
            <div class="prep-card-title">${p.subject}</div>
            <div class="prep-card-subject">${p.title}</div>
          </div>
          <div>${statusBadge[p.status] || statusBadge.draft}</div>
        </div>
        <div class="prep-card-meta">
          ${p.exam_date ? `<span class="badge badge-muted">📅 ${p.exam_date}</span>` : ''}
          <span class="badge badge-muted">📐 ${p.preparation_style || 'balanced'}</span>
          <span class="badge badge-muted">🕐 ${formatDate(p.created_at)}</span>
        </div>
        <div class="flex gap-2 mt-2">
          <button class="btn btn-primary btn-sm flex-1" onclick="openPrep('${p.id}')">Open Results</button>
          <button class="btn btn-secondary btn-sm" onclick="editPrep('${p.id}')">Edit</button>
          <button class="btn btn-ghost btn-sm btn-icon" onclick="deletePrep('${p.id}')" title="Delete">🗑️</button>
        </div>
      </div>`).join('')}
  </div>`;
}

window.openPrep = async (id) => {
  try {
    const prep = await api.getPreparation(id);
    const chapters = await api.listChapters(id);
    setState({ currentPreparation: prep, currentChapters: chapters });
    if (chapters.some(c => c.status === 'complete')) {
      window.navigate('results', { preparation_id: id });
    } else {
      window.navigate('wizard', { preparation_id: id, edit: true });
    }
  } catch (e) {
    showToast('Error', e.message, 'error');
  }
};

window.editPrep = (id) => window.navigate('wizard', { preparation_id: id, edit: true });

window.deletePrep = async (id) => {
  if (!confirm('Delete this preparation and all its data? This cannot be undone.')) return;
  try {
    await api.deletePreparation(id);
    showToast('Deleted', 'Preparation removed.', 'success');
    renderDashboard();
  } catch (e) {
    showToast('Error', e.message, 'error');
  }
};

