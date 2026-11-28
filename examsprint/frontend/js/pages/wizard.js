/**
 * Preparation Wizard - multi-step creation flow.
 */
import { api } from '../api.js';
import { state, setState, resetWizard } from '../state.js';
import { showToast, formatBytes, fileIcon, qs, qsa, setLoading } from '../utils.js';

export async function renderWizard(params = {}) {
  const container = qs('#page-wizard');
  if (!container) return;
  
  // Load existing prep if editing
  if (params.preparation_id && !state.currentPreparation) {
    try {
      const prep = await api.getPreparation(params.preparation_id);
      const chapters = await api.listChapters(params.preparation_id);
      setState({ currentPreparation: prep, currentChapters: chapters });
    } catch (e) {
      showToast('Error', e.message, 'error');
    }
  }
  
  const isEdit = !!(params.edit || (params.preparation_id && state.currentPreparation));
  
  container.innerHTML = `
    <div class="topbar">
      <div class="flex items-center gap-3">
        <button class="btn btn-ghost" onclick="navigate('dashboard')">← Back</button>
        <span class="topbar-title">${isEdit ? '✏️ Edit' : '➕ Create'} Preparation</span>
      </div>
    </div>
    <div class="page-content container">
      <!-- Wizard steps indicator -->
      <div class="wizard-steps" id="wizard-steps"></div>
      <!-- Step content -->
      <div id="wizard-step-content"></div>
      <!-- Navigation -->
      <div class="wizard-nav" id="wizard-nav"></div>
    </div>
  `;
  
  // If editing, initialize from existing data
  if (isEdit && state.currentPreparation) {
    const p = state.currentPreparation;
    state.wizardData = {
      ...state.wizardData,
      preparation_id: p.id,
      subject: p.subject,
      title: p.title,
      chapter_count: state.currentChapters.length,
      exam_context: p.exam_context || '',
      exam_date: p.exam_date || '',
      overall_instructions: p.overall_instructions || '',
      preparation_style: p.preparation_style || 'balanced',
      chapters: state.currentChapters.map(ch => ({
        id: ch.id,
        chapter_number: ch.chapter_number,
        name: ch.name,
        description: ch.description || '',
        question_count: ch.question_count || 10,
        marks_distribution: ch.marks_distribution || { '1-2': 3, '3-5': 4, '5-7': 3 },
        difficulty_mix: ch.difficulty_mix || { easy: 30, medium: 50, hard: 20 },
        answer_depth: ch.answer_depth || 'balanced',
        documents: []
      })),
      step: 2 // Go to chapter config if editing
    };
  } else if (!isEdit) {
    resetWizard();
  }
  
  renderWizardStep();
}

function renderWizardStep() {
  renderStepIndicator();
  
  const step = state.wizardData.step;
  const content = qs('#wizard-step-content');
  
  if (step === 1) renderStep1(content);
  else if (step === 2) renderStep2(content);
  else if (step === 3) renderStep3(content);
  else if (step === 4) renderStep4(content);
  
  renderWizardNav();
}

function renderStepIndicator() {
  const steps = [
    { n: 1, label: 'Subject Setup' },
    { n: 2, label: 'Chapter Config' },
    { n: 3, label: 'Review' },
    { n: 4, label: 'Generate' }
  ];
  const current = state.wizardData.step;
  qs('#wizard-steps').innerHTML = steps.map((s, i) => `
    <div class="wizard-step ${current > s.n ? 'done' : current === s.n ? 'active' : ''}">
      ${i > 0 ? '<div class="wizard-step-line"></div>' : ''}
      <div class="wizard-step-circle">${current > s.n ? '✓' : s.n}</div>
      <div class="wizard-step-label">${s.label}</div>
    </div>
  `).join('');
}

// ─── Step 1: Subject Info ─────────────────────────────────────────────────────
function renderStep1(container) {
  container.innerHTML = `
    <div class="card card-padded fade-in">
      <h2 class="mb-5" style="font-size:var(--text-2xl)">📚 Subject Setup</h2>
      
      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Subject Name <span style="color:red">*</span></label>
          <input type="text" class="input" id="f-subject" placeholder="e.g. Machine Learning, Database Systems"
            value="${state.wizardData.subject || ''}">
        </div>
        <div class="form-group">
          <label class="form-label">Preparation Title <span style="color:red">*</span></label>
          <input type="text" class="input" id="f-title" placeholder="e.g. Sem 6 Final Exam Prep"
            value="${state.wizardData.title || ''}">
        </div>
      </div>
      
      <div class="grid-2">
        <div class="form-group">
          <label class="form-label">Number of Chapters <span style="color:red">*</span></label>
          <input type="number" class="input" id="f-chapter-count" min="1" max="20"
            value="${state.wizardData.chapter_count || 3}">
          <div class="form-hint">Between 1 and 20 chapters</div>
        </div>
        <div class="form-group">
          <label class="form-label">Exam Date <span class="optional">(optional)</span></label>
          <input type="date" class="input" id="f-exam-date" value="${state.wizardData.exam_date || ''}">
        </div>
      </div>
      
      <div class="form-group">
        <label class="form-label">University / Exam Context <span class="optional">(optional)</span></label>
        <input type="text" class="input" id="f-exam-context" placeholder="e.g. VTU 6th sem, JNTU B.Tech"
          value="${state.wizardData.exam_context || ''}">
      </div>
      
      <div class="form-group">
        <label class="form-label">Overall Instructions <span class="optional">(optional)</span></label>
        <textarea class="textarea" id="f-instructions" rows="3"
          placeholder="e.g. Focus on derivations, use simple language, prioritize teacher-highlighted topics">${state.wizardData.overall_instructions || ''}</textarea>
      </div>
      
      <div class="form-group">
        <label class="form-label">Preparation Style</label>
        <div class="flex gap-3">
          ${['quick', 'balanced', 'thorough'].map(s => `
            <label style="flex:1;cursor:pointer">
              <input type="radio" name="prep-style" value="${s}" ${state.wizardData.preparation_style === s ? 'checked' : ''} style="display:none">
              <div class="layout-option ${state.wizardData.preparation_style === s ? 'selected' : ''}" id="style-${s}">
                <div>${s === 'quick' ? '⚡' : s === 'balanced' ? '⚖️' : '📚'}</div>
                <div style="font-weight:600;margin-top:4px;text-transform:capitalize">${s}</div>
                <div style="font-size:11px;color:var(--color-text-muted);margin-top:2px">
                  ${s === 'quick' ? 'Short answers, key points' : s === 'balanced' ? 'Mix of depths' : 'Detailed answers, thorough'}
                </div>
              </div>
            </label>`).join('')}
        </div>
      </div>
    </div>
  `;
  
  // Style picker interaction
  qsa('input[name="prep-style"]').forEach(r => {
    r.addEventListener('change', () => {
      qsa('.layout-option').forEach(o => o.classList.remove('selected'));
      qs(`#style-${r.value}`)?.classList.add('selected');
      state.wizardData.preparation_style = r.value;
    });
  });
}

function validateStep1() {
  const subject = qs('#f-subject')?.value?.trim();
  const title = qs('#f-title')?.value?.trim() || subject;
  const count = parseInt(qs('#f-chapter-count')?.value) || 3;
  
  if (!subject) { showToast('Required', 'Please enter a subject name.', 'warning'); return false; }
  if (count < 1 || count > 20) { showToast('Invalid', 'Chapter count must be 1–20.', 'warning'); return false; }
  
  const prevCount = state.wizardData.chapter_count;
  state.wizardData = {
    ...state.wizardData,
    subject,
    title: title || subject,
    chapter_count: count,
    exam_date: qs('#f-exam-date')?.value || '',
    exam_context: qs('#f-exam-context')?.value?.trim() || '',
    overall_instructions: qs('#f-instructions')?.value?.trim() || ''
  };
  
  // Initialize chapters array
  if (state.wizardData.chapters.length !== count) {
    const existing = state.wizardData.chapters;
    state.wizardData.chapters = Array.from({ length: count }, (_, i) => existing[i] || {
      chapter_number: i + 1,
      name: `Chapter ${i + 1}`,
      description: '',
      question_count: 10,
      marks_distribution: { '1-2': 3, '3-5': 4, '5-7': 3 },
      difficulty_mix: { easy: 30, medium: 50, hard: 20 },
      answer_depth: 'balanced',
      documents: []
    });
  }
  return true;
}

// ─── Step 2: Chapter Configuration ───────────────────────────────────────────
function renderStep2(container) {
  const chapters = state.wizardData.chapters;
  container.innerHTML = `
    <div class="fade-in">
      <div class="flex items-center justify-between mb-5">
        <h2 style="font-size:var(--text-2xl)">📖 Configure Chapters</h2>
        <span class="badge badge-muted">${chapters.length} chapter${chapters.length !== 1 ? 's' : ''}</span>
      </div>
      <div id="chapters-list">
        ${chapters.map((ch, i) => renderChapterCard(ch, i)).join('')}
      </div>
    </div>
  `;
  
  // Set up all chapter interactions
  chapters.forEach((ch, i) => setupChapterCard(i));
}

function renderChapterCard(ch, i) {
  const md = ch.marks_distribution || { '1-2': 3, '3-5': 4, '5-7': 3 };
  return `
    <div class="chapter-section" id="chapter-card-${i}">
      <div class="chapter-section-header" onclick="toggleChapter(${i})">
        <span class="chapter-toggle ${i === 0 ? 'open' : ''}" id="ch-toggle-${i}">▶</span>
        <span style="font-weight:600">Chapter ${ch.chapter_number}</span>
        <span id="ch-name-display-${i}" style="color:var(--color-text-muted);flex:1;margin-left:8px">${ch.name}</span>
        <span id="ch-status-${i}" class="badge badge-muted">${ch.documents?.length || 0} files</span>
      </div>
      <div class="chapter-section-body ${i === 0 ? '' : 'hidden'}" id="ch-body-${i}">
        <!-- Chapter Name -->
        <div class="form-group">
          <label class="form-label">Chapter Name <span style="color:red">*</span></label>
          <input type="text" class="input" id="ch-name-${i}" value="${ch.name}"
            placeholder="e.g. Introduction to Machine Learning">
        </div>
        
        <!-- Description -->
        <div class="form-group">
          <label class="form-label">Description / Syllabus Topics <span class="optional">(optional)</span></label>
          <textarea class="textarea" id="ch-desc-${i}" rows="3"
            placeholder="Paste the syllabus topics, notes, or describe what this chapter covers...">${ch.description || ''}</textarea>
          <div class="form-hint">Required if no files are uploaded</div>
        </div>
        
        <!-- File uploads -->
        <div class="form-group">
          <label class="form-label">Source Files <span class="optional">(optional)</span></label>
          <div class="grid-2 gap-3" style="margin-bottom:12px">
            ${[
              { key: 'notes', label: '📄 Notes / Study Material', hint: 'PDF, DOCX, TXT' },
              { key: 'pptx', label: '📊 Lecture PPTs', hint: 'PPTX, PPT' },
              { key: 'pyqs', label: '📚 Previous Year Questions', hint: 'PDF, DOCX, TXT' },
              { key: 'teacher', label: '👩‍🏫 Teacher Material', hint: 'Any format' }
            ].map(cat => `
              <div>
                <div style="font-size:12px;font-weight:600;margin-bottom:6px;color:var(--color-text-muted)">${cat.label}</div>
                <div class="upload-zone" id="drop-${i}-${cat.key}" data-chapter="${i}" data-cat="${cat.key}">
                  <div class="upload-zone-icon">📎</div>
                  <div class="upload-zone-text"><strong>Drop files</strong> or click to browse</div>
                  <div style="font-size:11px;color:var(--color-text-light);margin-top:4px">${cat.hint}</div>
                  <input type="file" id="file-${i}-${cat.key}" multiple accept=".pdf,.pptx,.ppt,.docx,.doc,.txt"
                    style="display:none" data-chapter="${i}" data-cat="${cat.key}">
                </div>
                <div id="filelist-${i}-${cat.key}"></div>
              </div>
            `).join('')}
          </div>
        </div>
        
        <!-- Question Config -->
        <div class="card" style="padding:var(--space-5);background:var(--color-surface-2)">
          <div class="flex items-center justify-between mb-4">
            <span style="font-weight:700">Question Configuration</span>
            <button class="btn btn-ghost btn-sm" onclick="copyConfigToAll(${i})">Copy to all chapters</button>
          </div>
          
          <div class="grid-2 gap-4">
            <div class="form-group" style="margin:0">
              <label class="form-label">Total Questions</label>
              <div class="flex gap-2 flex-wrap mt-2">
                ${[5, 10, 15, 20].map(n => `
                  <button class="btn btn-sm ${(ch.question_count === n) ? 'btn-primary' : 'btn-secondary'}"
                    onclick="setQCount(${i}, ${n}, this)">${n}</button>`).join('')}
                <input type="number" class="input" id="ch-qcount-${i}" min="1" max="50"
                  value="${ch.question_count}" style="width:60px;padding:4px 8px;text-align:center">
              </div>
            </div>
            
            <div class="form-group" style="margin:0">
              <label class="form-label">Answer Depth</label>
              <select class="select" id="ch-depth-${i}">
                <option value="quick" ${ch.answer_depth === 'quick' ? 'selected' : ''}>Quick (concise)</option>
                <option value="balanced" ${ch.answer_depth === 'balanced' ? 'selected' : ''}>Balanced</option>
                <option value="detailed" ${ch.answer_depth === 'detailed' ? 'selected' : ''}>Detailed</option>
              </select>
            </div>
          </div>
          
          <div class="form-group mt-4" style="margin-bottom:0">
            <label class="form-label">Marks Distribution</label>
            <div class="marks-dist-row mt-2">
              <div class="marks-band marks-band-1-2">
                <div class="marks-band-label">1–2 Marks</div>
                <input type="number" class="input" id="ch-m12-${i}" min="0" max="30" value="${md['1-2'] ?? 3}">
                <div style="font-size:10px;color:var(--color-text-muted)">short questions</div>
              </div>
              <div class="marks-band marks-band-3-5">
                <div class="marks-band-label">3–5 Marks</div>
                <input type="number" class="input" id="ch-m35-${i}" min="0" max="30" value="${md['3-5'] ?? 4}">
                <div style="font-size:10px;color:var(--color-text-muted)">medium questions</div>
              </div>
              <div class="marks-band marks-band-5-7">
                <div class="marks-band-label">5–7 Marks</div>
                <input type="number" class="input" id="ch-m57-${i}" min="0" max="30" value="${md['5-7'] ?? 3}">
                <div style="font-size:10px;color:var(--color-text-muted)">long questions</div>
              </div>
            </div>
            <div class="form-hint mt-2" id="ch-mdist-hint-${i}">Total: ${(md['1-2']||0)+(md['3-5']||0)+(md['5-7']||0)} questions</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

function setupChapterCard(i) {
  // File upload zones
  ['notes', 'pptx', 'pyqs', 'teacher'].forEach(cat => {
    const zone = qs(`#drop-${i}-${cat}`);
    const fileInput = qs(`#file-${i}-${cat}`);
    if (!zone || !fileInput) return;
    
    zone.addEventListener('click', () => fileInput.click());
    zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drag-over'); });
    zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('drag-over');
      handleFileSelect(i, cat, Array.from(e.dataTransfer.files));
    });
    fileInput.addEventListener('change', () => handleFileSelect(i, cat, Array.from(fileInput.files)));
  });
  
  // Marks distribution live hint
  ['ch-m12', 'ch-m35', 'ch-m57'].forEach(prefix => {
    qs(`#${prefix}-${i}`)?.addEventListener('input', () => updateMarksHint(i));
  });
  
  // Q count input sync
  qs(`#ch-qcount-${i}`)?.addEventListener('input', (e) => {
    state.wizardData.chapters[i].question_count = parseInt(e.target.value) || 10;
  });
}

function handleFileSelect(chapterIdx, category, files) {
  if (!files.length) return;
  
  const allowed = ['.pdf', '.pptx', '.ppt', '.docx', '.doc', '.txt'];
  const valid = files.filter(f => allowed.some(ext => f.name.toLowerCase().endsWith(ext)));
  const invalid = files.filter(f => !allowed.some(ext => f.name.toLowerCase().endsWith(ext)));
  
  if (invalid.length) showToast('Invalid files', `${invalid.map(f=>f.name).join(', ')} not supported.`, 'warning');
  if (!valid.length) return;
  
  // Store files in state
  if (!state.wizardData.chapters[chapterIdx].files) state.wizardData.chapters[chapterIdx].files = {};
  if (!state.wizardData.chapters[chapterIdx].files[category]) state.wizardData.chapters[chapterIdx].files[category] = [];
  state.wizardData.chapters[chapterIdx].files[category].push(...valid);
  
  renderFileList(chapterIdx, category);
  updateChapterFileCount(chapterIdx);
}

function renderFileList(chapterIdx, category) {
  const list = qs(`#filelist-${chapterIdx}-${category}`);
  if (!list) return;
  const files = state.wizardData.chapters[chapterIdx]?.files?.[category] || [];
  list.innerHTML = files.map((f, fi) => `
    <div class="file-item">
      <span class="file-item-icon">${fileIcon(f.name.split('.').pop())}</span>
      <span class="file-item-name" title="${f.name}">${f.name}</span>
      <span class="file-item-size">${formatBytes(f.size)}</span>
      <span class="file-item-remove" onclick="removeFile(${chapterIdx},'${category}',${fi})">✕</span>
    </div>
  `).join('');
}

function updateChapterFileCount(chapterIdx) {
  const ch = state.wizardData.chapters[chapterIdx];
  let total = 0;
  if (ch.files) Object.values(ch.files).forEach(arr => total += arr.length);
  if (ch.documents) total += ch.documents.length;
  const badge = qs(`#ch-status-${chapterIdx}`);
  if (badge) badge.textContent = `${total} file${total !== 1 ? 's' : ''}`;
}

function updateMarksHint(i) {
  const v1 = parseInt(qs(`#ch-m12-${i}`)?.value) || 0;
  const v2 = parseInt(qs(`#ch-m35-${i}`)?.value) || 0;
  const v3 = parseInt(qs(`#ch-m57-${i}`)?.value) || 0;
  const hint = qs(`#ch-mdist-hint-${i}`);
  if (hint) hint.textContent = `Total: ${v1+v2+v3} questions`;
}

window.toggleChapter = (i) => {
  const body = qs(`#ch-body-${i}`);
  const toggle = qs(`#ch-toggle-${i}`);
  body?.classList.toggle('hidden');
  toggle?.classList.toggle('open');
};

window.setQCount = (i, n, btn) => {
  state.wizardData.chapters[i].question_count = n;
  qsa(`#chapter-card-${i} .btn`).forEach(b => b.classList.remove('btn-primary'));
  btn.classList.add('btn-primary');
  const inp = qs(`#ch-qcount-${i}`);
  if (inp) inp.value = n;
};

window.removeFile = (chapterIdx, category, fi) => {
  state.wizardData.chapters[chapterIdx].files[category].splice(fi, 1);
  renderFileList(chapterIdx, category);
  updateChapterFileCount(chapterIdx);
};

window.copyConfigToAll = (fromIdx) => {
  const src = readChapterConfig(fromIdx);
  state.wizardData.chapters.forEach((_, i) => {
    if (i !== fromIdx) {
      state.wizardData.chapters[i].question_count = src.question_count;
      state.wizardData.chapters[i].marks_distribution = { ...src.marks_distribution };
      state.wizardData.chapters[i].answer_depth = src.answer_depth;
    }
  });
  showToast('Copied', 'Configuration applied to all chapters.', 'success');
};

function readChapterConfig(i) {
  const qcount = parseInt(qs(`#ch-qcount-${i}`)?.value) || state.wizardData.chapters[i].question_count;
  const m12 = parseInt(qs(`#ch-m12-${i}`)?.value) || 3;
  const m35 = parseInt(qs(`#ch-m35-${i}`)?.value) || 4;
  const m57 = parseInt(qs(`#ch-m57-${i}`)?.value) || 3;
  const depth = qs(`#ch-depth-${i}`)?.value || 'balanced';
  return {
    name: qs(`#ch-name-${i}`)?.value?.trim() || state.wizardData.chapters[i].name,
    description: qs(`#ch-desc-${i}`)?.value?.trim() || '',
    question_count: qcount,
    marks_distribution: { '1-2': m12, '3-5': m35, '5-7': m57 },
    answer_depth: depth
  };
}

function validateStep2() {
  const chapters = state.wizardData.chapters;
  for (let i = 0; i < chapters.length; i++) {
    const cfg = readChapterConfig(i);
    if (!cfg.name) { showToast('Required', `Chapter ${i+1} needs a name.`, 'warning'); return false; }
    // Check has content
    const hasDesc = !!cfg.description;
    const hasFiles = !!(state.wizardData.chapters[i].files && Object.values(state.wizardData.chapters[i].files).some(f => f.length > 0));
    const hasDocs = !!(state.wizardData.chapters[i].documents?.length);
    if (!hasDesc && !hasFiles && !hasDocs) {
      showToast('Missing Content', `Chapter ${i+1} (${cfg.name}) needs a description or at least one file.`, 'warning');
      // Open that chapter
      const body = qs(`#ch-body-${i}`);
      if (body?.classList.contains('hidden')) window.toggleChapter(i);
      return false;
    }
    Object.assign(state.wizardData.chapters[i], cfg);
    // Update display name
    const display = qs(`#ch-name-display-${i}`);
    if (display) display.textContent = cfg.name;
  }
  return true;
}

// ─── Step 3: Review ───────────────────────────────────────────────────────────
function renderStep3(container) {
  const wd = state.wizardData;
  const totalQ = wd.chapters.reduce((s, c) => s + (c.question_count || 10), 0);
  
  container.innerHTML = `
    <div class="card card-padded fade-in">
      <h2 class="mb-5" style="font-size:var(--text-2xl)">✅ Review Configuration</h2>
      
      <div class="card mb-5" style="padding:var(--space-5);background:var(--color-surface-2)">
        <div style="font-weight:700;margin-bottom:var(--space-3)">📋 Subject Details</div>
        <div class="review-row"><span class="review-label">Subject</span><span class="review-value">${wd.subject}</span></div>
        <div class="review-row"><span class="review-label">Title</span><span class="review-value">${wd.title}</span></div>
        <div class="review-row"><span class="review-label">Chapters</span><span class="review-value">${wd.chapter_count}</span></div>
        <div class="review-row"><span class="review-label">Total Questions</span><span class="review-value">${totalQ}</span></div>
        <div class="review-row"><span class="review-label">Style</span><span class="review-value">${wd.preparation_style}</span></div>
        ${wd.exam_date ? `<div class="review-row"><span class="review-label">Exam Date</span><span class="review-value">${wd.exam_date}</span></div>` : ''}
      </div>
      
      <div style="font-weight:700;margin-bottom:var(--space-3)">📖 Chapter Summary</div>
      ${wd.chapters.map(ch => {
        const md = ch.marks_distribution || {};
        const fileCount = Object.values(ch.files || {}).reduce((s, f) => s + f.length, 0) + (ch.documents?.length || 0);
        const hasContent = ch.description || fileCount > 0;
        return `
          <div class="card mb-3" style="padding:var(--space-4);${!hasContent ? 'border-color:var(--color-warning);background:#fffbeb' : ''}">
            <div class="flex items-center justify-between mb-2">
              <span style="font-weight:600">Ch.${ch.chapter_number}: ${ch.name}</span>
              ${!hasContent ? '<span class="badge badge-warning">⚠️ No content</span>' : '<span class="badge badge-success">✓ Ready</span>'}
            </div>
            <div class="flex gap-3 flex-wrap">
              <span class="badge badge-muted">📝 ${ch.question_count} questions</span>
              <span class="badge" style="background:#dbeafe;color:#1e40af">${md['1-2']||0}×(1-2M)</span>
              <span class="badge" style="background:#ede9fe;color:#6d28d9">${md['3-5']||0}×(3-5M)</span>
              <span class="badge" style="background:#fee2e2;color:#991b1b">${md['5-7']||0}×(5-7M)</span>
              <span class="badge badge-muted">📎 ${fileCount} files</span>
            </div>
          </div>`;
      }).join('')}
      
      ${wd.chapters.some(ch => !ch.description && !Object.values(ch.files || {}).some(f => f.length)) ?
        '<div class="alert alert-warning mt-4"><span>⚠️</span><div>Some chapters have no content. Add a description or files to generate questions for them.</div></div>' : ''}
    </div>
  `;
}

// ─── Step 4: Save & Generate ──────────────────────────────────────────────────
function renderStep4(container) {
  container.innerHTML = `
    <div class="card card-padded fade-in" style="text-align:center;padding:var(--space-12)">
      <div style="font-size:72px;margin-bottom:var(--space-5)">🚀</div>
      <h2 style="font-size:var(--text-3xl);margin-bottom:var(--space-4)">Ready to Generate!</h2>
      <p style="color:var(--color-text-muted);max-width:500px;margin:0 auto var(--space-8)">
        Your preparation is configured. Click below to save and start the AI generation process.
        This will analyze your materials, build a topic map, and generate your question bank with model answers.
      </p>
      <button class="btn btn-primary btn-xl" id="btn-save-generate">🤖 Save & Start Generation</button>
      <div style="margin-top:var(--space-4);font-size:var(--text-sm);color:var(--color-text-muted)">
        You can also save without generating and generate later chapter by chapter.
      </div>
      <button class="btn btn-secondary mt-3" id="btn-save-only">Save Only (generate later)</button>
    </div>
  `;
  
  qs('#btn-save-generate')?.addEventListener('click', () => saveAndGenerate(true));
  qs('#btn-save-only')?.addEventListener('click', () => saveAndGenerate(false));
}

async function saveAndGenerate(generate) {
  const btn = qs('#btn-save-generate') || qs('#btn-save-only');
  if (btn) btn.disabled = true;
  
  try {
    const wd = state.wizardData;
    
    // Create or use existing preparation
    let prepId = wd.preparation_id;
    if (!prepId) {
      const prep = await api.createPreparation({
        title: wd.title,
        subject: wd.subject,
        chapter_count: wd.chapter_count,
        exam_context: wd.exam_context || null,
        exam_date: wd.exam_date || null,
        overall_instructions: wd.overall_instructions || null,
        preparation_style: wd.preparation_style
      });
      prepId = prep.id;
      state.wizardData.preparation_id = prepId;
    } else {
      await api.updatePreparation(prepId, {
        title: wd.title, subject: wd.subject,
        exam_context: wd.exam_context || null,
        overall_instructions: wd.overall_instructions || null
      });
    }
    
    // Update chapters and upload files
    const chapters = await api.listChapters(prepId);
    for (let i = 0; i < wd.chapters.length; i++) {
      const ch = wd.chapters[i];
      const dbCh = chapters[i];
      if (!dbCh) continue;
      
      // Update chapter config
      await api.updateChapter(dbCh.id, {
        name: ch.name,
        description: ch.description || null,
        question_count: ch.question_count,
        marks_distribution: ch.marks_distribution,
        answer_depth: ch.answer_depth
      });
      
      // Upload files
      if (ch.files) {
        for (const [cat, files] of Object.entries(ch.files)) {
          if (files.length > 0) {
            try {
              await api.uploadDocuments(dbCh.id, cat, files);
              showToast('Uploaded', `Chapter ${i+1}: ${files.length} ${cat} file(s)`, 'success', 2000);
            } catch (e) {
              showToast('Upload Warning', `Chapter ${i+1} ${cat}: ${e.message}`, 'warning', 4000);
            }
          }
        }
      }
    }
    
    setState({ currentPreparation: { id: prepId, ...wd } });
    
    if (generate) {
      window.navigate('progress', { preparation_id: prepId });
    } else {
      showToast('Saved!', 'Preparation saved. You can generate later from the results page.', 'success');
      window.navigate('dashboard');
    }
  } catch (e) {
    showToast('Error', e.message, 'error');
    if (btn) btn.disabled = false;
  }
}

// ─── Wizard Navigation ────────────────────────────────────────────────────────
function renderWizardNav() {
  const step = state.wizardData.step;
  const nav = qs('#wizard-nav');
  if (!nav) return;
  
  nav.innerHTML = `
    ${step > 1 ? '<button class="btn btn-secondary" id="btn-back">← Back</button>' : '<div></div>'}
    <div class="flex gap-2">
      <button class="btn btn-primary btn-lg" id="btn-next">
        ${step === 4 ? '🏁 Finish' : step === 3 ? 'Continue →' : 'Next →'}
      </button>
    </div>
  `;
  
  qs('#btn-back')?.addEventListener('click', () => {
    state.wizardData.step--;
    renderWizardStep();
  });
  
  qs('#btn-next')?.addEventListener('click', async () => {
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !validateStep2()) return;
    if (step < 4) {
      state.wizardData.step++;
      renderWizardStep();
    }
  });
}

