/**
 * Export page - preview and download PDFs.
 */
import { api } from '../api.js';
import { state, setState } from '../state.js';
import { showToast, qs } from '../utils.js';

export async function renderExport(params = {}) {
  const container = qs('#page-export');
  if (!container) return;
  
  const prepId = params.preparation_id || state.currentPreparation?.id;
  if (!prepId) { window.navigate('dashboard'); return; }
  
  container.innerHTML = `
    <div class="topbar">
      <div class="flex items-center gap-3">
        <button class="btn btn-ghost" onclick="navigate('results', {preparation_id:'${prepId}'})">← Back</button>
        <span class="topbar-title">📥 Export Center</span>
      </div>
    </div>
    <div class="page-content">
      <div class="grid-2">
        <!-- Export options -->
        <div>
          <h2 style="font-size:var(--text-xl);margin-bottom:var(--space-5)">Export Options</h2>
          
          <!-- Export type -->
          <div class="card card-padded mb-4">
            <div style="font-weight:700;margin-bottom:var(--space-4)">📄 Document Type</div>
            <div class="flex flex-col gap-3">
              ${[
                { v: 'qa', label: '📋 Q&A Combined', desc: 'Questions with model answers' },
                { v: 'questions_only', label: '❓ Question Paper', desc: 'Questions only, no answers' },
                { v: 'answers_only', label: '✅ Answer Sheet', desc: 'Full model answers' },
                { v: 'micro_notes', label: '📇 Micro Note Cards', desc: 'A4 print-ready revision cards' }
              ].map(opt => `
                <label style="display:flex;align-items:flex-start;gap:12px;cursor:pointer;padding:12px;border:1.5px solid var(--color-border);border-radius:8px;transition:all 0.15s" 
                  id="export-opt-${opt.v}" onclick="selectExportType('${opt.v}', '${prepId}')">
                  <input type="radio" name="export-type" value="${opt.v}" style="margin-top:3px">
                  <div>
                    <div style="font-weight:600">${opt.label}</div>
                    <div style="font-size:12px;color:var(--color-text-muted)">${opt.desc}</div>
                  </div>
                </label>
              `).join('')}
            </div>
          </div>
          
          <!-- Cards per page (shown for micro notes) -->
          <div class="card card-padded mb-4" id="cpp-selector" style="display:none">
            <div style="font-weight:700;margin-bottom:var(--space-4)">🃏 Cards Per Page</div>
            <div class="layout-picker">
              ${[
                { v: 6, cols: 2, rows: 3 },
                { v: 9, cols: 3, rows: 3 },
                { v: 12, cols: 3, rows: 4 }
              ].map(l => `
                <div class="layout-option ${l.v === 9 ? 'selected' : ''}" onclick="selectCPP(${l.v})" id="cpp-${l.v}">
                  <div class="layout-grid" style="grid-template-columns:repeat(${l.cols}, 1fr)">
                    ${Array(l.v).fill('<div class="layout-grid-cell"></div>').join('')}
                  </div>
                  <div style="font-weight:700;margin-top:8px">${l.v}/page</div>
                  <div style="font-size:11px;color:var(--color-text-muted)">${l.cols}×${l.rows} grid</div>
                </div>
              `).join('')}
            </div>
          </div>
          
          <!-- Action buttons -->
          <div class="flex gap-3">
            <button class="btn btn-secondary flex-1" id="btn-preview" onclick="showExportPreview('${prepId}')">
              👁 Preview
            </button>
            <button class="btn btn-primary flex-1" id="btn-download" onclick="downloadExport('${prepId}')">
              📥 Download PDF
            </button>
          </div>
          
          <div class="alert alert-info mt-4">
            <span>ℹ️</span>
            <div>
              <strong>PDF Export:</strong> Requires Playwright or WeasyPrint installed on the server.
              If unavailable, you'll receive an HTML file you can print from your browser (Ctrl+P / Cmd+P).
            </div>
          </div>
        </div>
        
        <!-- Preview panel -->
        <div>
          <h2 style="font-size:var(--text-xl);margin-bottom:var(--space-5)">Preview</h2>
          <div id="export-preview-panel" style="border:1px solid var(--color-border);border-radius:var(--radius-lg);overflow:hidden;min-height:400px;background:white">
            <div class="empty-state" style="min-height:400px">
              <div class="empty-state-icon">👁</div>
              <div class="empty-state-title">Preview</div>
              <div class="empty-state-desc">Select an export type and click Preview to see the output.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
  
  // Default selection
  window.selectExportType('qa', prepId);
}

let selectedExportType = 'qa';
let selectedCPP = 9;

window.selectExportType = (type, prepId) => {
  selectedExportType = type;
  
  // Update radio visual
  document.querySelectorAll('[id^="export-opt-"]').forEach(el => {
    el.style.borderColor = el.id === `export-opt-${type}` ? 'var(--color-primary)' : 'var(--color-border)';
    el.style.background = el.id === `export-opt-${type}` ? 'var(--color-primary-light)' : '';
    el.querySelector('input[type="radio"]').checked = el.id === `export-opt-${type}`;
  });
  
  // Show/hide CPP selector
  const cpp = qs('#cpp-selector');
  if (cpp) cpp.style.display = type === 'micro_notes' ? 'block' : 'none';
};

window.selectCPP = (n) => {
  selectedCPP = n;
  document.querySelectorAll('[id^="cpp-"]').forEach(el => el.classList.remove('selected'));
  qs(`#cpp-${n}`)?.classList.add('selected');
};

window.showExportPreview = async (prepId) => {
  const btn = qs('#btn-preview');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Loading...'; }
  
  try {
    const html = await api.exportPreview(prepId, selectedExportType, selectedCPP);
    const preview = qs('#export-preview-panel');
    
    if (preview) {
      const iframe = document.createElement('iframe');
      iframe.style.cssText = 'width:100%;height:600px;border:none';
      preview.innerHTML = '';
      preview.appendChild(iframe);
      iframe.contentDocument.open();
      iframe.contentDocument.write(html);
      iframe.contentDocument.close();
    }
  } catch (e) {
    showToast('Preview Error', e.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '👁 Preview'; }
  }
};

window.downloadExport = async (prepId) => {
  const btn = qs('#btn-download');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Generating...'; }
  
  const exportData = {
    preparation_id: prepId,
    export_type: selectedExportType,
    cards_per_page: selectedCPP
  };
  
  try {
    let res;
    if (selectedExportType === 'micro_notes') {
      res = await api.exportMicroNotes(exportData);
    } else {
      res = await api.exportQuestions(exportData);
    }
    
    const ct = res.headers?.get('content-type') || '';
    
    if (ct.includes('application/pdf') || ct.includes('text/html')) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const ext = ct.includes('pdf') ? 'pdf' : 'html';
      a.href = url;
      a.download = `examsprint-${selectedExportType}.${ext}`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Downloaded!', `${ext.toUpperCase()} saved to your downloads.`, 'success');
    } else {
      const data = await res.json();
      if (data.html) {
        // Open as print page
        const w = window.open('', '_blank');
        w.document.write(data.html);
        w.document.close();
        showToast('Opened in new tab', 'Use Ctrl+P to print / save as PDF', 'info');
      } else {
        showToast('Export Note', data.error || 'Export generated', 'info');
      }
    }
  } catch (e) {
    showToast('Export Error', e.message, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '📥 Download PDF'; }
  }
};

