/**
 * Global application state.
 */

export const state = {
  preparations: [],
  currentPreparation: null,
  currentChapters: [],
  currentChapter: null,
  currentResults: null,
  wizardData: {
    step: 1,
    subject: '',
    title: '',
    chapter_count: 3,
    exam_context: '',
    exam_date: '',
    overall_instructions: '',
    preparation_style: 'balanced',
    chapters: []
  },
  filters: {
    chapter_id: null,
    marks: null,
    difficulty: null,
    topic: null
  },
  exportConfig: {
    type: 'qa',
    cards_per_page: 9
  },
  aiMode: 'unknown',
  activeJobs: {}
};

export function setState(updates) {
  Object.assign(state, updates);
}

export function resetWizard() {
  state.wizardData = {
    step: 1,
    subject: '',
    title: '',
    chapter_count: 3,
    exam_context: '',
    exam_date: '',
    overall_instructions: '',
    preparation_style: 'balanced',
    chapters: []
  };
}

