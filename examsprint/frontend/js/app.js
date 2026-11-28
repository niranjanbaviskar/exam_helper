/**
 * ExamSprint Application - Main Entry Point
 */
import { api } from './api.js';
import { state, setState, resetWizard } from './state.js';
import { showToast, showPage, qs, qsa } from './utils.js';
import { renderLanding } from './pages/landing.js';
import { renderDashboard } from './pages/dashboard.js';
import { renderWizard } from './pages/wizard.js';
import { renderProgress } from './pages/progress.js';
import { renderResults } from './pages/results.js';
import { renderMicroNotes } from './pages/micro-notes.js';
import { renderExport } from './pages/export.js';

// ─── Navigation ───────────────────────────────────────────────────────────────
function navigate(page, params = {}) {
  setState({ currentPage: page, pageParams: params });
  
  const landingEl = qs('#page-landing');
  const appShellEl = qs('#app-shell');

  if (page === 'landing') {
    appShellEl?.classList.add('hidden');
    landingEl?.classList.remove('hidden');
    landingEl?.classList.add('fade-in');
    renderLanding();
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (window.location.hash !== '#home') {
      history.replaceState(null, '', '#home');
    }
    return;
  }

  landingEl?.classList.add('hidden');
  appShellEl?.classList.remove('hidden');
  appShellEl?.classList.add('fade-in');

  const handlers = {
    dashboard: () => { showPage('page-dashboard'); renderDashboard(); },
    wizard: () => { showPage('page-wizard'); renderWizard(params); },
    progress: () => { showPage('page-progress'); renderProgress(params); },
    results: () => { showPage('page-results'); renderResults(params); },
    'micro-notes': () => { showPage('page-micro-notes'); renderMicroNotes(params); },
    export: () => { showPage('page-export'); renderExport(params); }
  };
  
  const handler = handlers[page];
  if (handler) handler();
  
  // Update sidebar active state
  qsa('.nav-item').forEach(n => {
    n.classList.toggle('active', n.dataset.page === page);
  });
  
  // Close mobile sidebar
  qs('.sidebar')?.classList.remove('open');
  window.scrollTo({ top: 0, behavior: 'auto' });
  if (window.location.hash !== `#${page}`) {
    history.replaceState(null, '', `#${page}`);
  }
}

window.navigate = navigate;

// ─── Initialize ───────────────────────────────────────────────────────────────
async function init() {
  // Resolve initial route (default to landing page)
  const validPages = ['landing', 'dashboard', 'wizard', 'progress', 'results', 'micro-notes', 'export'];
  const hashPage = window.location.hash.replace('#', '');
  const initialPage = validPages.includes(hashPage) ? hashPage : 'landing';

  // Render initial page immediately so landing/dashboard feels instant
  navigate(initialPage);

  // Support browser back/forward between hash routes
  window.addEventListener('hashchange', () => {
    const next = window.location.hash.replace('#', '');
    if (next === 'home') {
      if (state.currentPage !== 'landing') navigate('landing');
    } else if (validPages.includes(next) && state.currentPage !== next) {
      navigate(next);
    }
  });

  // Check backend health in background
  try {
    const health = await api.health();
    setState({ aiMode: health.ai_mode });
    
    const mockBanner = document.getElementById('mock-banner');
    if (mockBanner) {
      if (health.mock_mode || health.ai_mode === 'mock') {
        mockBanner.innerHTML = `⚠️ <strong>Mock Mode Active</strong> — AI responses are simulated. Add <code>GROQ_API_KEY</code> to <code>.env</code> for real AI generation. | Model: ${health.groq_model}`;
        mockBanner.style.display = 'flex';
      } else {
        mockBanner.innerHTML = `✅ <strong>Live Mode</strong> — Connected to Groq (${health.groq_model})`;
        mockBanner.style.display = 'flex';
        setTimeout(() => { mockBanner.style.display = 'none'; }, 5000);
      }
    }
  } catch (e) {
    if (state.currentPage !== 'landing') {
      showToast('Backend Offline', 'Start the backend server on port 8000. See README.md for instructions.', 'error', 0);
    }
    const mockBanner = document.getElementById('mock-banner');
    if (mockBanner) {
      mockBanner.innerHTML = '❌ <strong>Backend offline</strong> — Run: <code>cd backend && python -m uvicorn app.main:app --reload</code>';
      mockBanner.style.display = 'flex';
    }
  }
  
  // Set up sidebar navigation
  qsa('.nav-item[data-page]').forEach(item => {
    item.addEventListener('click', () => {
      const page = item.dataset.page;
      navigate(page);
    });
  });
  
  // Mobile sidebar toggle
  const menuToggle = qs('#menu-toggle');
  if (menuToggle) {
    menuToggle.addEventListener('click', () => {
      qs('.sidebar')?.classList.toggle('open');
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

