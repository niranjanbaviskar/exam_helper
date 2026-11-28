/**
 * ExamSprint Landing Page
 * Modern SaaS landing experience that transitions seamlessly into the dashboard.
 */
import { qs, qsa } from '../utils.js';

const FEATURES = [
  {
    icon: '🧠',
    title: 'AI Chapter Analysis',
    desc: 'AI analyzes your syllabus and study material to identify important concepts and topics.'
  },
  {
    icon: '❓',
    title: 'Smart Question Bank',
    desc: 'Generate structured questions and answers based on your chapters and study material.'
  },
  {
    icon: '📇',
    title: 'Quick Revision Micro Notes',
    desc: 'Convert lengthy study content into short, exam-focused revision notes.'
  },
  {
    icon: '🗂️',
    title: 'Smart Preparation Workflow',
    desc: 'Organize your subjects, chapters, topics and preparation in one place.'
  },
  {
    icon: '📥',
    title: 'Export & Study Anywhere',
    desc: 'Export your generated preparation material and revision content for offline study.'
  },
  {
    icon: '⚡',
    title: 'Less Reading. More Understanding.',
    desc: 'Focus your limited preparation time on important concepts rather than manually organizing everything.'
  }
];

const STEPS = [
  {
    num: '01',
    title: 'Upload Your Material',
    desc: 'Add your PDFs, notes, syllabus or study resources.'
  },
  {
    num: '02',
    title: 'Let AI Structure Your Preparation',
    desc: 'ExamSprint analyzes your content, organizes chapters and generates questions and revision material.'
  },
  {
    num: '03',
    title: 'Revise & Practice',
    desc: 'Study generated questions, revise micro notes and prepare efficiently for your exam.'
  }
];

const PREVIEW_PANELS = {
  preparations: {
    label: 'My Preparations',
    badge: 'UI Preview • Subject Workspace',
    html: `
      <div class="grid-3">
        <div class="prep-card">
          <div class="flex items-start justify-between">
            <div>
              <div class="prep-card-title">Operating Systems</div>
              <div class="prep-card-subject">CS401 • End-Sem Exam</div>
            </div>
            <span class="badge badge-success">Complete</span>
          </div>
          <div class="prep-card-meta">
            <span class="badge badge-muted">📖 5 Chapters</span>
            <span class="badge badge-muted">❓ 50 Questions</span>
          </div>
          <div class="progress-bar mt-2"><div class="progress-bar-fill" style="width:100%"></div></div>
        </div>
        <div class="prep-card">
          <div class="flex items-start justify-between">
            <div>
              <div class="prep-card-title">Database Systems</div>
              <div class="prep-card-subject">CS402 • Mid-Term</div>
            </div>
            <span class="badge badge-primary">Generating</span>
          </div>
          <div class="prep-card-meta">
            <span class="badge badge-muted">📖 4 Chapters</span>
            <span class="badge badge-muted">📇 24 Cards</span>
          </div>
          <div class="progress-bar mt-2"><div class="progress-bar-fill" style="width:72%"></div></div>
        </div>
        <div class="prep-card">
          <div class="flex items-start justify-between">
            <div>
              <div class="prep-card-title">Computer Networks</div>
              <div class="prep-card-subject">CS405 • Unit Test</div>
            </div>
            <span class="badge badge-muted">Draft</span>
          </div>
          <div class="prep-card-meta">
            <span class="badge badge-muted">📖 3 Chapters</span>
            <span class="badge badge-muted">📎 6 Files</span>
          </div>
          <div class="progress-bar mt-2"><div class="progress-bar-fill" style="width:30%"></div></div>
        </div>
      </div>`
  },
  analysis: {
    label: 'Chapter Analysis',
    badge: 'UI Preview • Topic Coverage Map',
    html: `
      <div class="grid-2">
        <div class="topic-item importance-critical">
          <div class="flex items-center gap-2">
            <span class="topic-name">Deadlock Prevention & Banker's Algorithm</span>
            <span class="badge badge-danger">critical</span>
            <span class="badge" style="background:#ede9fe;color:#6d28d9">📚 PYQ</span>
          </div>
          <div class="topic-subtopics">Coffman Conditions • Safe Sequence • Resource Allocation Graph</div>
        </div>
        <div class="topic-item importance-high">
          <div class="flex items-center gap-2">
            <span class="topic-name">CPU Scheduling Algorithms</span>
            <span class="badge badge-warning">high</span>
            <span class="badge" style="background:#fef3c7;color:#92400e">👩‍🏫 Priority</span>
          </div>
          <div class="topic-subtopics">FCFS • SJF • Round Robin • Turnaround & Waiting Time</div>
        </div>
        <div class="topic-item importance-high">
          <div class="flex items-center gap-2">
            <span class="topic-name">Process Synchronization & Semaphores</span>
            <span class="badge badge-warning">high</span>
          </div>
          <div class="topic-subtopics">Critical Section • Mutex • Producer-Consumer Problem</div>
        </div>
        <div class="topic-item importance-medium">
          <div class="flex items-center gap-2">
            <span class="topic-name">Virtual Memory & Page Replacement</span>
            <span class="badge badge-muted">medium</span>
          </div>
          <div class="topic-subtopics">LRU • Optimal • FIFO • Thrashing & Working Set</div>
        </div>
      </div>`
  },
  questions: {
    label: 'Question Bank',
    badge: 'UI Preview • Marks-Calibrated Q&A',
    html: `
      <div class="question-card">
        <div class="question-card-header">
          <div>
            <div class="flex gap-2 flex-wrap mb-2">
              <span class="badge badge-marks">6M</span>
              <span class="badge diff-chip-medium">Medium</span>
              <span class="badge origin-chip-pyq">📚 PYQ</span>
              <span class="badge badge-muted">Explain</span>
            </div>
            <div style="font-size:11px;color:var(--color-text-muted)">Ch.2: Deadlocks & Synchronization • Banker's Algorithm</div>
          </div>
        </div>
        <div class="question-card-body">
          <div class="question-text">Explain the four necessary conditions for a deadlock to occur, and illustrate how Banker's Algorithm ensures a safe state.</div>
        </div>
        <div class="answer-section">
          <div class="answer-label">Model Answer</div>
          <div style="font-size:13px;line-height:1.6;margin-top:6px">
            A deadlock occurs only if all four Coffman conditions hold simultaneously: Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. Banker's Algorithm checks resource requests against Available, Max, Allocation, and Need matrices before granting resources.
          </div>
          <div class="formula-block mt-3">Need[i][j] = Max[i][j] - Allocation[i][j]</div>
        </div>
      </div>`
  },
  micronotes: {
    label: 'Micro Notes',
    badge: 'UI Preview • Printable A4 Revision Cards',
    html: `
      <div class="grid-3">
        <div class="micro-card" style="border-top:3px solid #3498db">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#3498db">DEFINITION</div>
          <div style="font-weight:700;font-size:14px;margin:4px 0">Belady's Anomaly</div>
          <div style="font-size:12px;color:var(--color-text-muted);line-height:1.5">
            In FIFO page replacement, increasing the number of page frames can unexpectedly increase the number of page faults.
          </div>
          <div style="font-size:11px;color:var(--color-text-muted);border-top:1px dashed var(--color-border);padding-top:6px;margin-top:8px">💡 Only happens in non-stack algorithms like FIFO</div>
        </div>
        <div class="micro-card" style="border-top:3px solid #9b59b6">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#9b59b6">FORMULA</div>
          <div style="font-weight:700;font-size:14px;margin:4px 0">Effective Access Time</div>
          <div style="font-family:monospace;background:#f0f0ff;padding:6px 8px;border-radius:4px;font-size:11px;margin:4px 0">EAT = (1 - p) × ma + p × pft</div>
          <div style="font-size:11px;color:var(--color-text-muted);border-top:1px dashed var(--color-border);padding-top:6px;margin-top:8px">💡 p = page fault rate, ma = memory access</div>
        </div>
        <div class="micro-card" style="border-top:3px solid #27ae60">
          <div style="font-size:10px;font-weight:700;text-transform:uppercase;color:#27ae60">STEPS</div>
          <div style="font-weight:700;font-size:14px;margin:4px 0">Safety Check Algorithm</div>
          <ul style="font-size:12px;line-height:1.5;color:var(--color-text-muted)">
            <li>1. Set Work = Available, Finish[i] = false</li>
            <li>2. Find i where Need[i] ≤ Work</li>
            <li>3. Work += Allocation[i]; Finish[i] = true</li>
          </ul>
        </div>
      </div>`
  },
  progress: {
    label: 'Preparation Progress',
    badge: 'UI Preview • Real-Time AI Pipeline',
    html: `
      <div class="gen-chapter-row" style="margin-bottom:0">
        <div class="flex items-center justify-between mb-3">
          <span class="gen-chapter-name" style="margin:0">Ch. 2: Process Synchronization & Deadlocks</span>
          <span class="badge badge-success">✓ Complete</span>
        </div>
        <div class="progress-bar mb-4" style="height:8px">
          <div class="progress-bar-fill" style="width:100%"></div>
        </div>
        <div class="stage-list">
          <div class="stage-item done"><div class="stage-icon done">✓</div><div class="gen-stage-name">Analyzing chapter & mapping topics</div><div class="gen-stage-status">8 topics</div></div>
          <div class="stage-item done"><div class="stage-icon done">✓</div><div class="gen-stage-name">Planning marks-calibrated questions</div><div class="gen-stage-status">10 planned</div></div>
          <div class="stage-item done"><div class="stage-icon done">✓</div><div class="gen-stage-name">Generating answers & formulas</div><div class="gen-stage-status">Validated</div></div>
          <div class="stage-item done"><div class="stage-icon done">✓</div><div class="gen-stage-name">Creating micro-note revision cards</div><div class="gen-stage-status">9 cards</div></div>
        </div>
      </div>`
  }
};

let cleanupObservers = [];

export function renderLanding() {
  const container = qs('#page-landing');
  if (!container) return;

  // Clean up previous listeners/observers if re-rendered
  cleanupObservers.forEach(fn => fn());
  cleanupObservers = [];

  container.innerHTML = `
    <div class="landing-root">
      <!-- Sticky / Floating Navbar -->
      <header class="lp-navbar" id="lp-navbar">
        <div class="lp-navbar-inner">
          <a class="lp-brand" onclick="lpScrollTo('lp-hero')">
            <div class="lp-brand-icon">E</div>
            <div>Exam<span>Sprint</span></div>
          </a>

          <nav class="lp-nav-links" aria-label="Landing Navigation">
            <a class="lp-nav-link" onclick="lpScrollTo('lp-hero')">Home</a>
            <a class="lp-nav-link" onclick="lpScrollTo('features')">Features</a>
            <a class="lp-nav-link" onclick="lpScrollTo('how-it-works')">How It Works</a>
            <a class="lp-nav-link" onclick="lpScrollTo('about')">About</a>
          </nav>

          <div class="lp-nav-actions">
            <button class="lp-btn-primary" id="lp-nav-cta">
              🚀 Start Preparing
            </button>
            <button class="lp-mobile-toggle" id="lp-mobile-toggle" aria-label="Toggle Menu" aria-expanded="false">
              ☰
            </button>
          </div>
        </div>

        <div class="lp-mobile-menu" id="lp-mobile-menu">
          <a class="lp-nav-link" onclick="lpMobileNav('lp-hero')">Home</a>
          <a class="lp-nav-link" onclick="lpMobileNav('features')">Features</a>
          <a class="lp-nav-link" onclick="lpMobileNav('how-it-works')">How It Works</a>
          <a class="lp-nav-link" onclick="lpMobileNav('about')">About</a>
          <button class="lp-btn-primary mt-2" id="lp-mobile-cta">🚀 Start Preparing</button>
        </div>
      </header>

      <!-- Hero Section -->
      <section class="lp-hero" id="lp-hero">
        <div class="lp-hero-bg">
          <div class="lp-hero-grid"></div>
          <div class="lp-orb lp-orb-1"></div>
          <div class="lp-orb lp-orb-2"></div>
          <div class="lp-orb lp-orb-3"></div>
        </div>

        <div class="lp-container lp-hero-grid-layout">
          <div>
            <div class="lp-eyebrow">
              <span class="lp-eyebrow-dot"></span>
              AI-Powered Exam Preparation for Engineering Students
            </div>
            <h1 class="lp-hero-title">
              Your syllabus is huge.<br>
              <span class="lp-gradient-text">Your exam time isn't.</span>
            </h1>
            <p class="lp-hero-subtitle">
              Turn your study material into a smart, structured exam preparation plan. Generate topic-wise questions, answers and quick revision notes with AI — so you focus on what matters most before your exam.
            </p>
            <div class="lp-hero-ctas">
              <button class="lp-btn-primary lp-btn-lg" id="lp-hero-cta">
                🚀 Start Preparing
              </button>
              <button class="lp-btn-secondary" onclick="lpScrollTo('features')">
                Explore Features ↓
              </button>
            </div>
            <div class="lp-hero-microcopy">
              <span>✨</span>
              <span>From overwhelming syllabus to exam-ready preparation.</span>
            </div>
          </div>

          <!-- Interactive Product Showcase Mockup -->
          <div class="lp-showcase">
            <div class="lp-showcase-glow"></div>
            <div class="lp-mockup-window">
              <div class="lp-mockup-topbar">
                <div class="lp-window-dots"><span></span><span></span><span></span></div>
                <div class="lp-mockup-pill">AI Workspace • Live Preview</div>
              </div>

              <div class="lp-mockup-body">
                <div class="lp-mockup-header">
                  <div>
                    <div class="lp-mockup-subject">Operating Systems (CS401)</div>
                    <div class="lp-mockup-meta">4 Chapters • Exam in 5 days • Balanced Mode</div>
                  </div>
                  <span class="lp-mini-badge cyan">Exam-Ready</span>
                </div>

                <div class="lp-mockup-tabs">
                  <button class="lp-mockup-tab active" data-showcase="overview">Progress</button>
                  <button class="lp-mockup-tab" data-showcase="question">Questions</button>
                  <button class="lp-mockup-tab" data-showcase="notes">Revision</button>
                </div>

                <div class="lp-mockup-stats">
                  <div class="lp-stat-box">
                    <div class="lp-stat-val lp-counter" data-target="48">48</div>
                    <div class="lp-stat-lbl">AI Questions</div>
                  </div>
                  <div class="lp-stat-box">
                    <div class="lp-stat-val lp-counter" data-target="24">24</div>
                    <div class="lp-stat-lbl">Micro Notes</div>
                  </div>
                  <div class="lp-stat-box">
                    <div class="lp-stat-val"><span class="lp-counter" data-target="92">92</span>%</div>
                    <div class="lp-stat-lbl">Topic Coverage</div>
                  </div>
                </div>

                <div id="lp-showcase-panel">
                  ${renderShowcasePanel('overview')}
                </div>
              </div>
            </div>

            <!-- Floating Micro-Note Card -->
            <div class="lp-floating-card">
              <div class="lp-floating-tag">📇 Micro Note Card</div>
              <div class="lp-floating-title">Banker's Safety Check</div>
              <div class="lp-floating-formula">Need[i] = Max[i] - Alloc[i]</div>
              <div style="font-size:11px;color:var(--color-text-muted);margin-top:6px">
                ✓ Grant only if Need[i] ≤ Available
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Features Section -->
      <section class="lp-section lp-section-alt" id="features">
        <div class="lp-container">
          <div class="lp-section-header lp-reveal">
            <span class="lp-section-tag">Core Capabilities</span>
            <h2 class="lp-section-title">Everything you need to conquer your syllabus</h2>
            <p class="lp-section-desc">
              Built around how engineering students actually study before exams — turning messy PDFs and lecture slides into structured, high-yield preparation.
            </p>
          </div>

          <div class="lp-features-grid">
            ${FEATURES.map((f, idx) => `
              <div class="lp-feature-card lp-reveal" style="transition-delay:${idx * 60}ms">
                <div class="lp-feature-icon">${f.icon}</div>
                <h3 class="lp-feature-title">${f.title}</h3>
                <p class="lp-feature-desc">${f.desc}</p>
              </div>
            `).join('')}
          </div>
        </div>
      </section>

      <!-- How It Works Section -->
      <section class="lp-section" id="how-it-works">
        <div class="lp-container">
          <div class="lp-section-header lp-reveal">
            <span class="lp-section-tag">Simple 3-Step Workflow</span>
            <h2 class="lp-section-title">From raw notes to exam readiness in minutes</h2>
            <p class="lp-section-desc">
              No complicated setup. Upload what you have, let AI organize the structure, and start revising right away.
            </p>
          </div>

          <div class="lp-steps-grid">
            ${STEPS.map((s, idx) => `
              <div class="lp-step-card lp-reveal" style="transition-delay:${idx * 90}ms">
                <div class="lp-step-num">${s.num}</div>
                <h3 class="lp-step-title">${s.title}</h3>
                <p class="lp-step-desc">${s.desc}</p>
              </div>
            `).join('')}
          </div>
        </div>
      </section>

      <!-- Why ExamSprint Section -->
      <section class="lp-section lp-section-alt" id="why-examsprint">
        <div class="lp-container lp-why-grid">
          <div class="lp-reveal">
            <span class="lp-section-tag">Built for Real Exam Pressure</span>
            <h2 class="lp-section-title" style="text-align:left">When the syllabus is endless, study smarter.</h2>
            <p class="lp-section-desc" style="text-align:left">
              Engineering exams test breadth and depth under tight deadlines. ExamSprint eliminates the prep chaos so your energy goes straight into understanding.
            </p>
            <div class="lp-pain-list">
              <div class="lp-pain-item"><span class="lp-pain-dot"></span> Too many subjects.</div>
              <div class="lp-pain-item"><span class="lp-pain-dot"></span> Too many chapters.</div>
              <div class="lp-pain-item"><span class="lp-pain-dot"></span> Too little time.</div>
              <div class="lp-pain-item"><span class="lp-pain-dot"></span> No idea what to prioritize.</div>
              <div class="lp-pain-item"><span class="lp-pain-dot"></span> Hours wasted making notes manually.</div>
            </div>
          </div>

          <div class="lp-compare-grid lp-reveal">
            <div class="lp-compare-card lp-compare-before">
              <div class="lp-compare-label">✕ Before</div>
              <ul class="lp-compare-list">
                <li><span>📄</span> Unorganized PDFs</li>
                <li><span>📚</span> Massive syllabus</li>
                <li><span>😵</span> Confusing topics</li>
                <li><span>⏳</span> No revision plan</li>
              </ul>
            </div>

            <div class="lp-compare-card lp-compare-after">
              <div class="lp-compare-label">✓ With ExamSprint</div>
              <ul class="lp-compare-list">
                <li><span>🗂️</span> Structured chapters</li>
                <li><span>❓</span> Topic-focused questions</li>
                <li><span>📇</span> Quick revision notes</li>
                <li><span>🚀</span> Organized preparation</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <!-- Product Preview Section -->
      <section class="lp-section" id="about">
        <div class="lp-container">
          <div class="lp-section-header lp-reveal">
            <span class="lp-section-tag">Product Preview</span>
            <h2 class="lp-section-title">Explore the ExamSprint Workspace</h2>
            <p class="lp-section-desc">
              Interactive UI preview of the implemented modules inside ExamSprint — switch tabs to inspect each view before jumping in.
            </p>
          </div>

          <div class="lp-preview-tabs lp-reveal" id="lp-preview-tabs">
            ${Object.entries(PREVIEW_PANELS).map(([key, item], i) => `
              <button class="lp-preview-tab ${i === 0 ? 'active' : ''}" data-preview="${key}">
                ${item.label}
              </button>
            `).join('')}
          </div>

          <div class="lp-preview-frame lp-reveal">
            <div class="lp-preview-bar">
              <div class="flex items-center gap-3">
                <div class="lp-window-dots">
                  <span style="background:#ef4444"></span>
                  <span style="background:#f59e0b"></span>
                  <span style="background:#22c55e"></span>
                </div>
                <span style="font-size:13px;font-weight:600;color:var(--color-text)" id="lp-preview-title">
                  ${PREVIEW_PANELS.preparations.label}
                </span>
              </div>
              <span class="badge badge-muted" id="lp-preview-badge">${PREVIEW_PANELS.preparations.badge}</span>
            </div>
            <div class="lp-preview-content" id="lp-preview-content">
              ${PREVIEW_PANELS.preparations.html}
            </div>
          </div>
        </div>
      </section>

      <!-- Final CTA Section -->
      <section class="lp-final-cta">
        <div class="lp-container lp-reveal">
          <h2>Your next exam starts with one step.</h2>
          <p>Stop organizing. Start preparing.</p>
          <button class="lp-btn-primary lp-btn-lg" id="lp-final-cta-btn">
            Start Your Preparation →
          </button>
        </div>
      </section>

      <!-- Minimal Footer -->
      <footer class="lp-footer">
        <div class="lp-container">
          <div class="lp-footer-grid">
            <div>
              <div class="lp-brand" onclick="lpScrollTo('lp-hero')">
                <div class="lp-brand-icon">E</div>
                <div>Exam<span>Sprint</span></div>
              </div>
              <p style="font-size:13px;max-width:300px;margin-top:10px;line-height:1.6">
                AI-powered exam preparation platform helping engineering students turn large syllabi into structured Q&A and quick revision notes.
              </p>
            </div>

            <div class="lp-footer-links">
              <a onclick="lpScrollTo('lp-hero')">Home</a>
              <a onclick="lpScrollTo('features')">Features</a>
              <a onclick="lpScrollTo('how-it-works')">How It Works</a>
              <a onclick="lpScrollTo('about')">About</a>
              <button class="lp-btn-primary" id="lp-footer-cta">Get Started</button>
            </div>
          </div>

          <div class="lp-footer-bottom">
            <span>© ${new Date().getFullYear()} ExamSprint. Built for focused exam preparation.</span>
            <span>PDF • PPTX • DOCX • TXT • A4 Revision Cards</span>
          </div>
        </div>
      </footer>
    </div>
  `;

  bindLandingEvents();
}

function renderShowcasePanel(tab) {
  if (tab === 'question') {
    return `
      <div class="lp-q-preview">
        <div class="lp-q-badges">
          <span class="lp-mini-badge blue">6 Marks</span>
          <span class="lp-mini-badge violet">Medium</span>
          <span class="lp-mini-badge cyan">Source-Based</span>
        </div>
        <div class="lp-q-text">Compare Round Robin and Shortest Job First (SJF) CPU scheduling algorithms with turnaround time trade-offs.</div>
        <div class="lp-q-ans">Model Answer: SJF minimizes average waiting time but risks starvation; Round Robin guarantees fairness via time quantum q...</div>
      </div>`;
  }
  if (tab === 'notes') {
    return `
      <div class="lp-q-preview">
        <div class="lp-q-badges">
          <span class="lp-mini-badge violet">Concept Card</span>
          <span class="lp-mini-badge cyan">High Priority</span>
        </div>
        <div class="lp-q-text">Virtual Memory & Thrashing</div>
        <div class="lp-q-ans">• Occurs when paging time exceeds execution time<br>• Prevent using Working Set Model (Δ window)<br>• Tip: More frames ≠ fewer faults in FIFO (Belady's Anomaly)</div>
      </div>`;
  }
  return `
    <div class="lp-chapter-list">
      <div class="lp-ch-row">
        <div class="lp-ch-top"><span>Ch. 1: Process Scheduling</span><span>100%</span></div>
        <div class="lp-ch-bar"><div class="lp-ch-fill" style="width:100%"></div></div>
      </div>
      <div class="lp-ch-row">
        <div class="lp-ch-top"><span>Ch. 2: Deadlocks & Sync</span><span>85%</span></div>
        <div class="lp-ch-bar"><div class="lp-ch-fill" style="width:85%"></div></div>
      </div>
      <div class="lp-ch-row">
        <div class="lp-ch-top"><span>Ch. 3: Memory Management</span><span>68%</span></div>
        <div class="lp-ch-bar"><div class="lp-ch-fill" style="width:68%"></div></div>
      </div>
    </div>`;
}

function bindLandingEvents() {
  const goToDashboard = () => window.navigate('dashboard');

  ['#lp-nav-cta', '#lp-mobile-cta', '#lp-hero-cta', '#lp-final-cta-btn', '#lp-footer-cta'].forEach(id => {
    qs(id)?.addEventListener('click', goToDashboard);
  });

  // Mobile menu toggle
  const toggleBtn = qs('#lp-mobile-toggle');
  const mobileMenu = qs('#lp-mobile-menu');
  toggleBtn?.addEventListener('click', () => {
    const isOpen = mobileMenu?.classList.toggle('open');
    toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    toggleBtn.textContent = isOpen ? '✕' : '☰';
  });

  // Showcase interactive tabs
  qsa('.lp-mockup-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      qsa('.lp-mockup-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const panel = qs('#lp-showcase-panel');
      if (panel) panel.innerHTML = renderShowcasePanel(btn.dataset.showcase);
    });
  });

  // Product Preview interactive tabs
  qsa('#lp-preview-tabs .lp-preview-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      qsa('#lp-preview-tabs .lp-preview-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const key = btn.dataset.preview;
      const item = PREVIEW_PANELS[key];
      if (!item) return;
      const titleEl = qs('#lp-preview-title');
      const badgeEl = qs('#lp-preview-badge');
      const contentEl = qs('#lp-preview-content');
      if (titleEl) titleEl.textContent = item.label;
      if (badgeEl) badgeEl.textContent = item.badge;
      if (contentEl) contentEl.innerHTML = item.html;
    });
  });

  // Navbar scroll effect
  const navbar = qs('#lp-navbar');
  const onScroll = () => {
    if (navbar) navbar.classList.toggle('scrolled', window.scrollY > 24);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  cleanupObservers.push(() => window.removeEventListener('scroll', onScroll));

  // Scroll-triggered reveals
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reveals = qsa('.lp-reveal');
  if (prefersReduced || !('IntersectionObserver' in window)) {
    reveals.forEach(el => el.classList.add('visible'));
  } else {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    reveals.forEach(el => observer.observe(el));
    cleanupObservers.push(() => observer.disconnect());
  }

  // Animated counters in Hero showcase
  if (!prefersReduced) {
    qsa('.lp-counter').forEach(el => {
      const target = parseInt(el.dataset.target, 10);
      if (isNaN(target)) return;
      let current = 0;
      const step = Math.max(1, Math.ceil(target / 24));
      const timer = setInterval(() => {
        current = Math.min(target, current + step);
        el.textContent = current;
        if (current >= target) clearInterval(timer);
      }, 28);
      cleanupObservers.push(() => clearInterval(timer));
    });
  }
}

// Smooth scroll helpers
window.lpScrollTo = (id) => {
  const target = document.getElementById(id);
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};

window.lpMobileNav = (id) => {
  const menu = qs('#lp-mobile-menu');
  const toggleBtn = qs('#lp-mobile-toggle');
  menu?.classList.remove('open');
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-expanded', 'false');
    toggleBtn.textContent = '☰';
  }
  window.lpScrollTo(id);
};
