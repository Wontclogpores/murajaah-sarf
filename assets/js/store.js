// LocalStorage state store with versioned keys msarf:v1:*
const PREFIX = 'msarf:v1:';

const DEFAULTS = {
  theme: null,
  readSections: {},     // { [sectionId]: true }
  hardMarks: {},        // { [itemId]: { type: 'section'|'card'|'essay', materialId, title, refId } }
  leitner: {},          // { [cardId]: { box: 1|2|3, lastSeen: number, rating: 'mastered'|'hesitant'|'missed' } }
  quizScores: {},       // { [materialId]: { correct, total, answers: { [qId]: idx } } }
  drillStats: {},       // { [drillId]: { ok: boolean } }
  examHistory: [],      // [{ date, scoreSummary, durationSec, grades: {} }]
  essayDrafts: {},      // { [essayId]: string }
};

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : structuredClone(fallback);
  } catch {
    return structuredClone(fallback);
  }
}

function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

const listeners = new Set();
function notify() {
  for (const fn of listeners) fn();
}

export const store = {
  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  getTheme() {
    const saved = load('theme', null);
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  },

  setTheme(theme) {
    save('theme', theme);
    document.documentElement.classList.add('is-theme-switching');
    document.documentElement.setAttribute('data-theme', theme);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        document.documentElement.classList.remove('is-theme-switching');
      });
    });
    notify();
  },

  toggleTheme() {
    const next = this.getTheme() === 'dark' ? 'light' : 'dark';
    this.setTheme(next);
    return next;
  },

  getReadMap() {
    return load('readSections', DEFAULTS.readSections);
  },

  isSectionRead(id) {
    return Boolean(this.getReadMap()[id]);
  },

  toggleSectionRead(id) {
    const map = this.getReadMap();
    if (map[id]) delete map[id];
    else map[id] = true;
    save('readSections', map);
    notify();
    return Boolean(map[id]);
  },

  getHardMap() {
    return load('hardMarks', DEFAULTS.hardMarks);
  },

  isHard(id) {
    return Boolean(this.getHardMap()[id]);
  },

  toggleHard(id, meta) {
    const map = this.getHardMap();
    if (map[id]) {
      delete map[id];
    } else {
      map[id] = meta;
    }
    save('hardMarks', map);
    notify();
    return Boolean(map[id]);
  },

  setHard(id, meta, value) {
    const map = this.getHardMap();
    if (value) map[id] = meta;
    else delete map[id];
    save('hardMarks', map);
    notify();
  },

  getHardCount() {
    return Object.keys(this.getHardMap()).length;
  },

  getLeitnerMap() {
    return load('leitner', DEFAULTS.leitner);
  },

  rateCard(cardId, rating, meta) {
    const map = this.getLeitnerMap();
    const cur = map[cardId]?.box || 1;
    let nextBox = 1;
    if (rating === 'mastered') nextBox = Math.min(3, cur + 1);
    else if (rating === 'hesitant') nextBox = Math.max(1, cur);
    else nextBox = 1;
    map[cardId] = { box: nextBox, rating, lastSeen: Date.now() };
    save('leitner', map);
    if (rating === 'missed' && meta) {
      this.setHard(cardId, meta, true);
    } else if (rating === 'mastered') {
      const h = this.getHardMap();
      if (h[cardId]?.type === 'card') {
        delete h[cardId];
        save('hardMarks', h);
      }
    }
    notify();
    return map[cardId];
  },

  getQuizMap() {
    return load('quizScores', DEFAULTS.quizScores);
  },

  saveQuizAnswer(materialId, qId, selectedIdx, totalCount, isCorrect) {
    const map = this.getQuizMap();
    const entry = map[materialId] || { answers: {}, correctMap: {}, total: totalCount };
    entry.answers[qId] = selectedIdx;
    entry.correctMap[qId] = isCorrect;
    entry.total = totalCount;
    entry.correct = Object.values(entry.correctMap).filter(Boolean).length;
    map[materialId] = entry;
    save('quizScores', map);
    notify();
    return entry;
  },

  resetQuiz(materialId) {
    const map = this.getQuizMap();
    delete map[materialId];
    save('quizScores', map);
    notify();
  },

  getDrillMap() {
    return load('drillStats', DEFAULTS.drillStats);
  },

  saveDrillResult(drillId, ok) {
    const map = this.getDrillMap();
    map[drillId] = { ok, at: Date.now() };
    save('drillStats', map);
    notify();
  },

  getEssayDrafts() {
    return load('essayDrafts', DEFAULTS.essayDrafts);
  },

  saveEssayDraft(essayId, text) {
    const map = this.getEssayDrafts();
    map[essayId] = text;
    save('essayDrafts', map);
  },

  getExamHistory() {
    return load('examHistory', DEFAULTS.examHistory);
  },

  recordExam(entry) {
    const list = this.getExamHistory();
    list.unshift(entry);
    save('examHistory', list.slice(0, 20));
    notify();
  },
};

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
export function toArNum(val) {
  return String(val).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
}
