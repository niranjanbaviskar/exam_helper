/**
 * Generation Progress Page - real-time SSE updates.
 */
import { api } from '../api.js';
import { state, setState } from '../state.js';
import { showToast, qs } from '../utils.js';

const STAGES = [
  { key: 'validate_inputs', label: 'Validating inputs' },
  { key: 'extract_documents', label: 'Extracting documents' },
  { key: 'normalize_sources', label: 'Normalizing sources' },
  { key: 'chapter_analysis', label: 'Analyzing chapter' },
  { key: 'question_planning', label: 'Planning questions' },
  { key: 'question_generation', label: 'Generating Q&A' },
  { key: 'validation', label: 'Validating results' },
  { key: 'micro_note_generation', label: 'Creating revision cards' },
  { key: 'persisting', label: 'Saving results' },
  { key: 'complete', label: 'Complete!' }
];

export async function renderProgress(params = {}) {
  const container = qs('#page-progress');
  if (!container) return;
  
  const prepId = params.preparation_id || state.currentPreparation?.id;
  if (!prepId) { window.navigate('dashboard'); return; }
  
  container.innerHTML = `
    <div class="topbar">
      <span class="topbar-title">🤖 AI Generation in Progress</span>
    </div>
    <div class="page-content container">
      <div class="gen-progress-container">
        <div class="card card-padded mb-6" style="text-align:center">
          <div style="font-size:48px;margin-bottom:16px">🤖</div>
          <h2 style="font-size:var(--text-2xl);margin-bottom:8px">Generating Your Question Bank</h2>
          <p style="color:var(--color-text-muted)">AI is analyzing your materials, building topic maps, and creating exam-ready questions.</p>
          <div class="progress-bar mt-5" style="max-width:400px;margin:16px auto 0">
            <div class="progress-bar-fill" id="overall-progress" style="width:0%"></div>
          </div>
          <div id="overall-pct" style="margin-top:8px;font-size:13px;color:var(--color-text-muted)">Starting...</div>
        </div>
        <div id="chapter-jobs"></div>
      </div>
    </div>
  `;
  
  // Start generation
  try {
    const jobsRes = await api.generateAll(prepId);
    const jobs = jobsRes.jobs || [];
    
    if (!jobs.length) {
      showToast('Warning', 'No chapters ready for generation. Add descriptions or files.', 'warning');
      window.navigate('wizard', { preparation_id: prepId, edit: true });
      return;
    }
    
    setState({ activeJobs: {} });
    renderJobCards(jobs);
    
    // Subscribe to each job
    let completedJobs = 0;
    for (const job of jobs) {
      state.activeJobs[job.job_id] = { status: 'pending', stage: 'pending', progress: 0 };
      
      api.subscribeToJob(job.job_id, (event) => {
        updateJobCard(job.job_id, job.chapter_name, event);
        updateOverallProgress(jobs.length, completedJobs);
      }, (finalEvent) => {
        completedJobs++;
        updateJobCard(job.job_id, job.chapter_name, { ...finalEvent, progress: 1.0 });
        updateOverallProgress(jobs.length, completedJobs);
        
        if (completedJobs === jobs.length) {
          onAllComplete(prepId);
        }
      });
    }
  } catch (e) {
    showToast('Error', e.message, 'error');
    qs('#chapter-jobs').innerHTML = `<div class="alert alert-danger">${e.message}</div>`;
  }
}

function renderJobCards(jobs) {
  const container = qs('#chapter-jobs');
  container.innerHTML = jobs.map(job => `
    <div class="gen-chapter-row" id="job-${job.job_id}">
      <div class="flex items-center justify-between">
        <div class="gen-chapter-name">${job.chapter_name}</div>
        <span class="badge badge-muted" id="job-status-${job.job_id}">Pending</span>
      </div>
      <div class="progress-bar mt-3 mb-3" style="height:8px">
        <div class="progress-bar-fill" id="job-prog-${job.job_id}" style="width:0%"></div>
      </div>
      <div class="stage-list" id="job-stages-${job.job_id}">
        ${STAGES.map(s => `
          <div class="stage-item pending" id="stage-${job.job_id}-${s.key}">
            <div class="stage-icon pending" id="stage-icon-${job.job_id}-${s.key}">○</div>
            <div class="gen-stage-name">${s.label}</div>
            <div class="gen-stage-status" id="stage-msg-${job.job_id}-${s.key}"></div>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');
}

function updateJobCard(jobId, chapterName, event) {
  const { stage, progress, status, message } = event;
  
  // Update progress bar
  const progBar = qs(`#job-prog-${jobId}`);
  if (progBar) progBar.style.width = `${(progress || 0) * 100}%`;
  
  // Update status badge
  const statusBadge = qs(`#job-status-${jobId}`);
  if (statusBadge) {
    const styles = { running: 'badge-primary', complete: 'badge-success', failed: 'badge-danger', pending: 'badge-muted' };
    statusBadge.className = `badge ${styles[status] || 'badge-muted'}`;
    statusBadge.textContent = status === 'complete' ? '✓ Complete' : status === 'failed' ? '✗ Failed' : (stage || status || 'running');
  }
  
  // Update stages
  if (stage) {
    STAGES.forEach(s => {
      const stageEl = qs(`#stage-${jobId}-${s.key}`);
      const iconEl = qs(`#stage-icon-${jobId}-${s.key}`);
      const msgEl = qs(`#stage-msg-${jobId}-${s.key}`);
      if (!stageEl) return;
      
      const stageIdx = STAGES.findIndex(st => st.key === s.key);
      const currentIdx = STAGES.findIndex(st => st.key === stage);
      
      if (stageIdx < currentIdx || (status === 'complete')) {
        stageEl.className = 'stage-item done';
        if (iconEl) { iconEl.className = 'stage-icon done'; iconEl.textContent = '✓'; }
      } else if (s.key === stage) {
        stageEl.className = 'stage-item running';
        if (iconEl) { iconEl.className = 'stage-icon running'; iconEl.innerHTML = '<div class="spinner" style="width:12px;height:12px;border-width:2px"></div>'; }
        if (msgEl && message) msgEl.textContent = message;
      }
    });
  }
}

function updateOverallProgress(total, completed) {
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const bar = qs('#overall-progress');
  const pctEl = qs('#overall-pct');
  if (bar) bar.style.width = `${pct}%`;
  if (pctEl) pctEl.textContent = `${completed}/${total} chapters complete (${pct}%)`;
}

function onAllComplete(prepId) {
  const bar = qs('#overall-progress');
  if (bar) { bar.style.width = '100%'; bar.style.background = 'var(--color-success)'; }
  
  showToast('Generation Complete! 🎉', 'Your question bank and revision cards are ready.', 'success', 5000);
  
  setTimeout(() => {
    window.navigate('results', { preparation_id: prepId });
  }, 2000);
}

