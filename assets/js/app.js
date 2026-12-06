// موجه التطبيق الرئيس (Hash Router + View Transitions + Dialog Light-Dismiss Fallback)
import { store, toArNum } from './store.js';
import { renderHome } from './views/home.js';
import { renderMaterial } from './views/material.js';
import { renderFlashcards } from './views/flashcards.js';
import { renderQuiz } from './views/quiz.js';
import { renderDrills } from './views/drills.js';
import { renderCompare } from './views/compare.js';
import { renderExam, clearExamTimer } from './views/exam.js';
import { renderReview } from './views/review.js';

const viewRoot = document.getElementById('app-view');
const hardBadge = document.getElementById('hard-count-badge');
const themeBtn = document.getElementById('theme-toggle');
const themeLabel = document.getElementById('theme-label');

function updateThemeUI() {
  const cur = store.getTheme();
  document.documentElement.setAttribute('data-theme', cur);
  if (themeLabel) themeLabel.textContent = cur === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي';
  const metaTheme = document.getElementById('theme-color-meta');
  if (metaTheme) metaTheme.setAttribute('content', cur === 'dark' ? '#141916' : '#F6F3EB');
}

function updateHardBadge() {
  const n = store.getHardCount();
  if (hardBadge) {
    hardBadge.textContent = toArNum(n);
    hardBadge.hidden = n === 0;
  }
}

function parseRoute() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const parts = raw.split('/').filter(Boolean);
  return { raw, parts };
}

function setActiveNav(routeKey) {
  document.querySelectorAll('.nav-tab').forEach((a) => {
    a.classList.toggle('is-active', a.dataset.route === routeKey);
  });
}

let renderToken = 0;
let activeTransition = null;

async function renderRoute() {
  const token = ++renderToken;
  clearExamTimer();
  const { parts } = parseRoute();
  const head = parts[0] || '';

  const routeKey =
    head === '' ? 'home'
    : head === 'm' ? 'home'
    : head === 'cards' ? 'cards'
    : head === 'quiz' ? 'quiz'
    : head === 'drills' ? 'drills'
    : head === 'compare' ? 'compare'
    : head === 'exam' ? 'exam'
    : head === 'review' ? 'review'
    : 'home';

  setActiveNav(routeKey);

  const nextContainer = document.createElement('div');
  nextContainer.innerHTML = '<div class="empty-box"><p class="section-hint">جارٍ التحميل...</p></div>';

  const doRender = async () => {
    nextContainer.innerHTML = '';
    try {
      if (head === 'm' && parts[1]) {
        await renderMaterial(nextContainer, parts[1], parts[2] || null, navigate);
      } else if (head === 'cards') {
        await renderFlashcards(nextContainer, parts[1] || null, navigate);
      } else if (head === 'quiz') {
        await renderQuiz(nextContainer, parts[1] || null, navigate);
      } else if (head === 'drills') {
        await renderDrills(nextContainer, parts[1] || null, navigate);
      } else if (head === 'compare') {
        await renderCompare(nextContainer, navigate);
      } else if (head === 'exam') {
        await renderExam(nextContainer, navigate);
      } else if (head === 'review') {
        await renderReview(nextContainer, navigate);
      } else {
        await renderHome(nextContainer, navigate);
      }
    } catch (err) {
      nextContainer.innerHTML = '';
      const box = document.createElement('div');
      box.className = 'empty-box';
      const h = document.createElement('h2');
      h.className = 'block-title';
      h.textContent = 'تعذر تحميل البيانات حاليًّا';
      const p = document.createElement('p');
      p.className = 'section-hint';
      p.textContent = 'تحقّق من جاهزية ملفات المذكرات ثم أعد المحاولة.';
      box.append(h, p);
      nextContainer.appendChild(box);
    }
  };

  await doRender();
  if (token !== renderToken) return;

  const swapDOM = () => {
    viewRoot.replaceChildren(nextContainer);
  };

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (document.startViewTransition && !reduceMotion) {
    try {
      activeTransition?.skipTransition?.();
    } catch {}
    const t = document.startViewTransition(swapDOM);
    activeTransition = t;
    t.ready?.catch(() => {});
    t.updateCallbackDone?.catch(() => {});
    t.finished
      .catch(() => {})
      .finally(() => {
        if (activeTransition === t) activeTransition = null;
        if (token === renderToken) {
          document.getElementById('view-heading')?.focus({ preventScroll: true });
        }
      });
  } else {
    swapDOM();
    document.getElementById('view-heading')?.focus({ preventScroll: true });
  }
}

export function navigate(path) {
  const target = '#' + (path.startsWith('/') ? path : '/' + path);
  if (location.hash === target) renderRoute();
  else location.hash = target;
}

// Mandatory fallback for <dialog closedby="any"> per modern-web-guidance
function setupDialogLightDismiss() {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

function init() {
  updateThemeUI();
  updateHardBadge();
  store.subscribe(updateHardBadge);

  themeBtn?.addEventListener('click', () => {
    store.toggleTheme();
    updateThemeUI();
  });

  setupDialogLightDismiss();
  window.addEventListener('hashchange', renderRoute);
  renderRoute();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

init();
