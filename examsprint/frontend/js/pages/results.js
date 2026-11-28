/**
 * Results workspace - question bank, topic coverage, micro notes, export.
 */
import { api } from '../api.js';
import { state, setState } from '../state.js';
import { showToast, marksBadge, diffBadge, originBadge, escapeHtml, qs, qsa, confirmAction, truncate, cardTypeColor } from '../utils.js';

let activeTab = 'questions';
let filters = { chapter_id: null, marks: null, difficulty: null };
let allResults = {};

export async function renderResults(params = {}) {
  const container = qs('#page-results');
  if (!container) return;
  
  const prepId = params.preparation_id || state.currentPreparation?.id;
  if (!prepId) { window.navigate('dashboard'); return; }
  
  container.innerHTML = `
    <div class="topbar">
      <div class="flex items-center gap-3">
        <button class="btn btn-ghost" onclick="navigate('dashboard')">← Back</button>
        <span class="topbar-title" id="results-title">📋 Results</span>
      </div>
      <div class="topbar-actions">
        <button class="btn btn-secondary btn-sm" onclick="navigate('progress', {preparation_id:'${prepId}'})">🔄 Re-generate</button>
        <button class="btn btn-primary btn-sm" onclick="navigate('export', {preparation_id:'${prepId}'})">📥 Export</button>
      </div>
    </div>
    
    <!-- Tabs -->
    <div class="tabs" style="padding:0 var(--space-8);background:white;border-bottom:2px solid var(--color-border)">
      <button class="tab-btn active" data-tab="questions" onclick="switchTab('questions', this)">❓ Questions <span class="tab-count" id="q-count">0</span></button>
      <button class="tab-btn" data-tab="topics" onclick="switchTab('topics', this)">🗺️ Topic Coverage</button>
      <button class="tab-btn" data-tab="micronotes" onclick="switchTab('micronotes', this)">📇 Micro Notes <span class="tab-count" id="mn-count">0</span></button>
    </div>
    
    <div class="page-content" style="max-width:100%">
      <div id="tab-questions"></div>
      <div id="tab-topics" class="hidden"></div>
      <div id="tab-micronotes" class="hidden"></div>
    </div>
  `;
  
  // Load data
  try {
    const [prep, chapters] = await Promise.all([
      api.getPreparation(prepId),
      api.listChapters(prepId)
    ]);
    setState({ currentPreparation: prep, currentChapters: chapters });
    qs('#results-title').textContent = `📋 ${prep.subject} — Results`;
    
    // Load all chapter results — try all chapters, not just status=complete
    allResults = {};
    for (const ch of chapters) {
      try {
        const r = await api.getChapterResults(ch.id);
        // Only store if there's actual content
        if ((r.questions?.length || 0) + (r.topics?.length || 0) + (r.micro_notes?.length || 0) > 0) {
          allResults[ch.id] = { ...r, chapter_name: ch.name, chapter_number: ch.chapter_number };
        } else if (ch.status === 'complete') {
          // Status says complete but no content — still show (might be empty gen)
          allResults[ch.id] = { ...r, chapter_name: ch.name, chapter_number: ch.chapter_number };
        }
      } catch (e) {
        console.warn(`Could not load results for chapter ${ch.id}:`, e.message);
      }
    }
    
    renderQuestionsTab(prepId, chapters);
    renderTopicsTab(chapters);
    renderMicroNotesTab(chapters);
    
    // Update counts
    const totalQ = Object.values(allResults).reduce((s, r) => s + (r.questions?.length || 0), 0);
    const totalMN = Object.values(allResults).reduce((s, r) => s + (r.micro_notes?.length || 0), 0);
    qs('#q-count').textContent = totalQ;
    qs('#mn-count').textContent = totalMN;
    
  } catch (e) {
    showToast('Error', e.message, 'error');
    qs('#tab-questions').innerHTML = `<div class="alert alert-danger">${e.message}</div>`;
  }
}

window.switchTab = (tab, btn) => {
  qsa('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  qsa('[id^="tab-"]').forEach(t => t.classList.add('hidden'));
  qs(`#tab-${tab}`)?.classList.remove('hidden');
  activeTab = tab;
};

// ─── Questions Tab ────────────────────────────────────────────────────────────
function renderQuestionsTab(prepId, chapters) {
  const container = qs('#tab-questions');
  if (!container) return;
  
  const completedChapters = chapters.filter(c => allResults[c.id]);
  if (!completedChapters.length) {
    container.innerHTML = `<div class="empty-state">
      <div class="empty-state-icon">📋</div>
      <div class="empty-state-title">No results yet</div>
      <div class="empty-state-desc">Generate questions for your chapters first.</div>
      <button class="btn btn-primary mt-4" onclick="navigate('progress', {preparation_id:'${prepId}'})">Start Generation</button>
    </div>`;
    return;
  }
  
  container.innerHTML = `
    <!-- Filter bar -->
    <div class="filter-bar">
      <span class="filter-label">Chapter:</span>
      <button class="filter-chip active" onclick="filterBy('chapter_id', null, this)">All</button>
      ${completedChapters.map(ch => `
        <button class="filter-chip" onclick="filterBy('chapter_id', '${ch.id}', this)">Ch.${ch.chapter_number}: ${truncate(ch.name, 20)}</button>
      `).join('')}
      <span class="filter-label" style="margin-left:12px">Marks:</span>
      <button class="filter-chip active" onclick="filterBy('marks', null, this)">All</button>
      ${[2,4,6].map(m => `<button class="filter-chip" onclick="filterBy('marks', ${m}, this)">${m}M</button>`).join('')}
      <span class="filter-label" style="margin-left:12px">Difficulty:</span>
      <button class="filter-chip active" onclick="filterBy('difficulty', null, this)">All</button>
      ${['easy','medium','hard'].map(d => `<button class="filter-chip" onclick="filterBy('difficulty', '${d}', this)">${d}</button>`).join('')}
    </div>
    <div id="questions-grid" style="padding:var(--space-5)"></div>
  `;
  
  renderFilteredQuestions();
}

function renderFilteredQuestions() {
  const container = qs('#questions-grid');
  if (!container) return;
  
  let questions = [];
  for (const r of Object.values(allResults)) {
    for (const q of (r.questions || [])) {
      questions.push({ ...q, chapter_name: r.chapter_name, chapter_number: r.chapter_number });
    }
  }
  
  // Apply filters
  if (filters.chapter_id) questions = questions.filter(q => q.chapter_id === filters.chapter_id);
  if (filters.marks) questions = questions.filter(q => q.marks === filters.marks || q.marks <= filters.marks + 1);
  if (filters.difficulty) questions = questions.filter(q => q.difficulty === filters.difficulty);
  
  if (!questions.length) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🔍</div><div class="empty-state-title">No questions match filters</div></div>';
    return;
  }
  
  container.innerHTML = questions.map((q, i) => `
    <div class="question-card mb-4" id="qcard-${q.id}">
      <div class="question-card-header">
        <div style="flex:1">
          <div class="flex gap-2 flex-wrap mb-2">
            ${marksBadge(q.marks)}
            ${diffBadge(q.difficulty)}
            ${originBadge(q.origin_type)}
            ${q.question_type ? `<span class="badge badge-muted">${q.question_type}</span>` : ''}
            ${q.validation_status === 'flagged' ? '<span class="badge badge-warning">⚠️ Flagged</span>' : ''}
            ${q.is_edited ? '<span class="badge badge-muted">✏️ Edited</span>' : ''}
          </div>
          <div style="font-size:11px;color:var(--color-text-muted)">Ch.${q.chapter_number}: ${q.chapter_name} ${q.topic_name ? '• ' + q.topic_name : ''}</div>
        </div>
        <div class="flex gap-2 items-start">
          <button class="btn btn-ghost btn-sm btn-icon" onclick="toggleSave('${q.id}', this)" title="Star/Save">${q.is_saved ? '⭐' : '☆'}</button>
          <button class="btn btn-ghost btn-sm btn-icon" onclick="editQuestion('${q.id}')" title="Edit">✏️</button>
          <button class="btn btn-ghost btn-sm btn-icon" onclick="regenQuestion('${q.id}', this)" title="Regenerate">🔄</button>
          <button class="btn btn-ghost btn-sm btn-icon" onclick="deleteQuestion('${q.id}')" title="Delete">🗑️</button>
        </div>
      </div>
      
      <div class="question-card-body">
        <div class="question-text">${escapeHtml(q.question_text)}</div>
      </div>
      
      <div style="padding:0 var(--space-5) var(--space-3)">
        <button class="answer-reveal-btn" onclick="toggleAnswer('${q.id}', this)">
          👁 Show Answer
        </button>
      </div>
      
      <div class="answer-section hidden" id="ans-${q.id}">
        <div class="answer-label">Model Answer</div>
        <div class="answer-text mt-2" style="font-size:14px;line-height:1.7">${escapeHtml(q.answer_text || '')}</div>
        ${q.answer_points?.length ? `
          <ul class="answer-points-list mt-3">
            ${q.answer_points.map(p => `<li>${escapeHtml(p)}</li>`).join('')}
          </ul>` : ''}
        ${q.formula_example ? `<div class="formula-block mt-3">📐 ${escapeHtml(q.formula_example)}</div>` : ''}
        ${q.source_references?.length ? `
          <div style="margin-top:12px;font-size:11px;color:var(--color-text-muted)">
            Sources: ${q.source_references.join(', ')}
          </div>` : ''}
      </div>
    </div>
  `).join('');
}

window.filterBy = (key, value, btn) => {
  filters[key] = value;
  // Update active button
  const siblings = btn.parentElement?.querySelectorAll('.filter-chip');
  siblings?.forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderFilteredQuestions();
};

window.toggleAnswer = (qId, btn) => {
  const ans = qs(`#ans-${qId}`);
  if (!ans) return;
  const hidden = ans.classList.toggle('hidden');
  btn.textContent = hidden ? '👁 Show Answer' : '🙈 Hide Answer';
};

window.toggleSave = async (qId, btn) => {
  try {
    const isSaved = btn.textContent === '⭐';
    await api.updateQuestion(qId, { is_saved: !isSaved });
    btn.textContent = isSaved ? '☆' : '⭐';
  } catch (e) { showToast('Error', e.message, 'error'); }
};

window.deleteQuestion = async (qId) => {
  if (!confirmAction('Delete this question?')) return;
  try {
    await api.deleteQuestion(qId);
    qs(`#qcard-${qId}`)?.remove();
    showToast('Deleted', '', 'success', 2000);
  } catch (e) { showToast('Error', e.message, 'error'); }
};

window.regenQuestion = async (qId, btn) => {
  btn.disabled = true; btn.textContent = '⏳';
  try {
    const updated = await api.regenerateQuestion(qId);
    showToast('Regenerated!', 'Question updated successfully.', 'success');
    // Update the card text
    const card = qs(`#qcard-${qId}`);
    if (card) {
      const qText = card.querySelector('.question-text');
      if (qText) qText.textContent = updated.question_text;
      const ansEl = qs(`#ans-${qId} .answer-text`);
      if (ansEl) ansEl.textContent = updated.answer_text;
    }
  } catch (e) { showToast('Error', e.message, 'error'); }
  finally { btn.disabled = false; btn.textContent = '🔄'; }
};

window.editQuestion = (qId) => {
  // Find question
  let q;
  for (const r of Object.values(allResults)) {
    q = r.questions?.find(x => x.id === qId);
    if (q) break;
  }
  if (!q) return;
  
  showEditModal(q);
};

function showEditModal(q) {
  const existing = qs('#edit-modal');
  if (existing) existing.remove();
  
  const modal = document.createElement('div');
  modal.id = 'edit-modal';
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <div class="modal-title">✏️ Edit Question</div>
        <span class="modal-close" onclick="closeEditModal()">✕</span>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">Question Text</label>
          <textarea class="textarea" id="edit-qtext" rows="3">${escapeHtml(q.question_text)}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Answer Text</label>
          <textarea class="textarea" id="edit-atext" rows="6">${escapeHtml(q.answer_text || '')}</textarea>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Marks</label>
            <input type="number" class="input" id="edit-marks" value="${q.marks}" min="1" max="10">
          </div>
          <div class="form-group">
            <label class="form-label">Difficulty</label>
            <select class="select" id="edit-diff">
              <option value="easy" ${q.difficulty==='easy'?'selected':''}>Easy</option>
              <option value="medium" ${q.difficulty==='medium'?'selected':''}>Medium</option>
              <option value="hard" ${q.difficulty==='hard'?'selected':''}>Hard</option>
            </select>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeEditModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveEditQuestion('${q.id}')">Save Changes</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  setTimeout(() => modal.classList.add('visible'), 10);
}

window.closeEditModal = () => {
  const m = qs('#edit-modal');
  m?.classList.remove('visible');
  setTimeout(() => m?.remove(), 300);
};

window.saveEditQuestion = async (qId) => {
  const qText = qs('#edit-qtext')?.value?.trim();
  const aText = qs('#edit-atext')?.value?.trim();
  const marks = parseInt(qs('#edit-marks')?.value) || 2;
  const diff = qs('#edit-diff')?.value || 'medium';
  
  if (!qText) { showToast('Required', 'Question text required', 'warning'); return; }
  
  try {
    const updated = await api.updateQuestion(qId, {
      question_text: qText, answer_text: aText, marks, difficulty: diff
    });
    // Update display
    const card = qs(`#qcard-${qId}`);
    if (card) {
      card.querySelector('.question-text').textContent = qText;
      const ansEl = qs(`#ans-${qId} .answer-text`);
      if (ansEl) ansEl.textContent = aText;
    }
    window.closeEditModal();
    showToast('Saved!', 'Question updated.', 'success');
  } catch (e) { showToast('Error', e.message, 'error'); }
};

// ─── Topics Tab ───────────────────────────────────────────────────────────────
function renderTopicsTab(chapters) {
  const container = qs('#tab-topics');
  if (!container) return;
  
  let allTopics = [];
  for (const ch of chapters) {
    const r = allResults[ch.id];
    if (r?.topics) {
      allTopics.push({ ...ch, topics: r.topics });
    }
  }
  
  if (!allTopics.length) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🗺️</div><div class="empty-state-title">No topic maps yet</div><div class="empty-state-desc">Generate content first to see topic coverage.</div></div>';
    return;
  }
  
  container.innerHTML = `
    <div style="padding:var(--space-5)">
      ${allTopics.map(ch => `
        <div class="card mb-5">
          <div class="card-header">
            <span style="font-weight:700">Ch.${ch.chapter_number}: ${ch.name}</span>
            <span class="badge badge-muted">${ch.topics.length} topics</span>
          </div>
          <div class="card-body">
            <div class="grid-2">
              ${ch.topics.map(t => `
                <div class="topic-item importance-${t.importance}">
                  <div class="flex items-center gap-2">
                    <span class="topic-name">${t.topic}</span>
                    <span class="badge" style="background:${importanceColor(t.importance)}22;color:${importanceColor(t.importance)};font-size:10px">${t.importance}</span>
                    ${t.is_pyq_derived ? '<span class="badge" style="background:#ede9fe;color:#6d28d9;font-size:10px">📚 PYQ</span>' : ''}
                    ${t.is_teacher_priority ? '<span class="badge" style="background:#fef3c7;color:#92400e;font-size:10px">👩‍🏫 Teacher</span>' : ''}
                  </div>
                  ${t.subtopics?.length ? `<div class="topic-subtopics">${t.subtopics.join(' • ')}</div>` : ''}
                  ${t.summary ? `<div style="font-size:11px;color:var(--color-text-muted);margin-top:4px">${t.summary}</div>` : ''}
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function importanceColor(imp) {
  return { critical: '#7c3aed', high: '#dc2626', medium: '#d97706', low: '#94a3b8' }[imp] || '#94a3b8';
}

// ─── Micro Notes Tab ──────────────────────────────────────────────────────────
function renderMicroNotesTab(chapters) {
  const container = qs('#tab-micronotes');
  if (!container) return;
  
  let allCards = [];
  for (const ch of chapters) {
    const r = allResults[ch.id];
    if (r?.micro_notes?.length) {
      allCards.push({ chapter: ch, notes: r.micro_notes });
    }
  }
  
  if (!allCards.length) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📇</div><div class="empty-state-title">No revision cards yet</div></div>';
    return;
  }
  
  container.innerHTML = `
    <div style="padding:var(--space-5)">
      <div class="flex items-center justify-between mb-5">
        <span style="font-weight:700;font-size:var(--text-lg)">Revision Cards</span>
        <button class="btn btn-primary" onclick="navigate('export', {preparation_id:'${state.currentPreparation?.id}'})">📥 Export Cards</button>
      </div>
      ${allCards.map(c => `
        <div class="mb-6">
          <h3 style="margin-bottom:var(--space-4);color:var(--color-text-muted);font-size:var(--text-sm);text-transform:uppercase;letter-spacing:0.08em">
            Ch.${c.chapter.chapter_number}: ${c.chapter.name}
          </h3>
          <div class="grid-3">
            ${c.notes.map(n => renderMicroCard(n)).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function renderMicroCard(note) {
  const color = cardTypeColor(note.card_type);
  const content = note.content || {};
  let body = '';
  
  if (note.card_type === 'definition' && content.definition) {
    body += `<div style="font-style:italic;color:var(--color-text-muted);font-size:13px">${escapeHtml(content.definition)}</div>`;
  }
  if (content.formula) {
    body += `<div style="font-family:monospace;background:#f0f0ff;padding:4px 8px;border-radius:4px;font-size:12px;margin:4px 0">${escapeHtml(content.formula)}</div>`;
  }
  if (content.sections) {
    content.sections.forEach(s => {
      if (s.heading) body += `<div style="font-weight:700;font-size:12px;margin-top:6px;color:var(--color-text)">${escapeHtml(s.heading)}</div>`;
      if (s.bullets) body += `<ul style="list-style:none;padding:0">${s.bullets.map(b => `<li style="font-size:12px;line-height:1.5">• ${escapeHtml(b)}</li>`).join('')}</ul>`;
    });
  }
  if (content.bullets) {
    body += `<ul style="list-style:none;padding:0">${content.bullets.map(b => `<li style="font-size:12px;line-height:1.5">• ${escapeHtml(b)}</li>`).join('')}</ul>`;
  }
  if (content.steps) {
    body += `<ol style="list-style:none;padding:0;counter-reset:s">${content.steps.map((s,i) => `<li style="font-size:12px;line-height:1.5"><span style="color:var(--color-danger);font-weight:700">${i+1}. </span>${escapeHtml(s)}</li>`).join('')}</ol>`;
  }
  
  return `
    <div class="micro-card fade-in" style="border-top:3px solid ${color}">
      <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:${color}">${note.card_type.replace('_',' ')}</div>
      <div style="font-weight:700;font-size:14px;line-height:1.3;margin:4px 0">${escapeHtml(note.title)}</div>
      <div style="flex:1">${body}</div>
      ${content.memory_tip ? `<div style="font-size:11px;color:var(--color-text-muted);font-style:italic;border-top:1px dashed var(--color-border);padding-top:6px;margin-top:6px">💡 ${escapeHtml(content.memory_tip)}</div>` : ''}
      <div style="display:flex;gap:4px;margin-top:8px;justify-content:flex-end">
        <button class="btn btn-ghost btn-sm btn-icon" onclick="editMN('${note.id}')" title="Edit">✏️</button>
        <button class="btn btn-ghost btn-sm btn-icon" onclick="deleteMN('${note.id}')" title="Delete">🗑️</button>
      </div>
    </div>
  `;
}

window.editMN = (id) => {
  let note;
  for (const r of Object.values(allResults)) {
    note = r.micro_notes?.find(x => x.id === id);
    if (note) break;
  }
  if (!note) return;

  const existing = qs('#edit-mn-modal');
  if (existing) existing.remove();

  const content = note.content || {};
  const bulletsText = (content.bullets || []).join('\n');
  const stepsText = (content.steps || []).join('\n');

  const modal = document.createElement('div');
  modal.id = 'edit-mn-modal';
  modal.className = 'modal-overlay';
  modal.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <div class="modal-title">✏️ Edit Revision Card</div>
        <span class="modal-close" onclick="closeMNModal()">✕</span>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label">Card Title</label>
          <input type="text" class="input" id="mn-edit-title" value="${escapeHtml(note.title)}">
        </div>
        ${content.definition !== undefined ? `
          <div class="form-group">
            <label class="form-label">Definition</label>
            <textarea class="textarea" id="mn-edit-def" rows="3">${escapeHtml(content.definition || '')}</textarea>
          </div>` : ''}
        ${content.formula !== undefined ? `
          <div class="form-group">
            <label class="form-label">Formula</label>
            <input type="text" class="input" id="mn-edit-formula" value="${escapeHtml(content.formula || '')}">
          </div>` : ''}
        <div class="form-group">
          <label class="form-label">${content.steps ? 'Steps (one per line)' : 'Key Points / Bullets (one per line)'}</label>
          <textarea class="textarea" id="mn-edit-list" rows="4">${escapeHtml(content.steps ? stepsText : bulletsText)}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Memory Tip</label>
          <input type="text" class="input" id="mn-edit-tip" value="${escapeHtml(content.memory_tip || '')}">
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary" onclick="closeMNModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveMN('${note.id}')">Save Card</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  setTimeout(() => modal.classList.add('visible'), 10);
};

window.closeMNModal = () => {
  const m = qs('#edit-mn-modal');
  m?.classList.remove('visible');
  setTimeout(() => m?.remove(), 300);
};

window.saveMN = async (id) => {
  let note;
  for (const r of Object.values(allResults)) {
    note = r.micro_notes?.find(x => x.id === id);
    if (note) break;
  }
  if (!note) return;

  const title = qs('#mn-edit-title')?.value?.trim();
  if (!title) { showToast('Required', 'Card title is required', 'warning'); return; }

  const newContent = { ...(note.content || {}) };
  const defEl = qs('#mn-edit-def');
  if (defEl) newContent.definition = defEl.value.trim();
  const formEl = qs('#mn-edit-formula');
  if (formEl) newContent.formula = formEl.value.trim();
  const listEl = qs('#mn-edit-list');
  if (listEl) {
    const items = listEl.value.split('\n').map(s => s.trim()).filter(Boolean);
    if (newContent.steps) newContent.steps = items;
    else newContent.bullets = items;
  }
  const tipEl = qs('#mn-edit-tip');
  if (tipEl) newContent.memory_tip = tipEl.value.trim();

  try {
    await api.updateMicroNote(id, { title, content: newContent });
    window.closeMNModal();
    showToast('Saved!', 'Revision card updated.', 'success');
    renderResults({ preparation_id: state.currentPreparation?.id });
  } catch (e) { showToast('Error', e.message, 'error'); }
};

window.deleteMN = async (id) => {
  if (!confirmAction('Delete this card?')) return;
  try {
    await api.deleteMicroNote(id);
    // Refresh tab
    renderResults({ preparation_id: state.currentPreparation?.id });
  } catch (e) { showToast('Error', e.message, 'error'); }
};

