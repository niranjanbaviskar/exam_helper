/**
 * Micro Notes page stub (redirects to results micro notes tab).
 */
import { state } from '../state.js';
import { qs } from '../utils.js';

export function renderMicroNotes(params = {}) {
  const prepId = params.preparation_id || state.currentPreparation?.id;
  if (prepId) {
    window.navigate('results', { preparation_id: prepId });
    // Switch to micro notes tab after render
    setTimeout(() => {
      const btn = qs('[data-tab="micronotes"]');
      if (btn) window.switchTab('micronotes', btn);
    }, 500);
  } else {
    window.navigate('dashboard');
  }
}

