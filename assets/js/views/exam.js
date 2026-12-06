// محاكاة الامتحان المقالي بمؤقت + الإجابة النموذجية + التقييم الذاتي
import { fetchAllMaterials } from '../data.js';
import { el, renderInline } from '../render-blocks.js';
import { store, toArNum } from '../store.js';

let activeTimer = null;

export function clearExamTimer() {
  if (activeTimer) {
    clearInterval(activeTimer);
    activeTimer = null;
  }
}

export async function renderExam(container, navigate) {
  clearExamTimer();
  const materials = await fetchAllMaterials();

  let phase = 'setup'; // setup | running | review
  let selectedMatIds = new Set(materials.map((m) => m.id));
  let questionCount = 5;
  let minutesLimit = 45;
  let onlyMaterialSource = false;

  let examQuestions = [];
  let secondsLeft = 0;
  let timerEl = null;
  let grades = {}; // { [essayId]: 'mastered' | 'partial' | 'missed' }
  let revealed = {}; // { [essayId]: true }

  const formatClock = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${toArNum(String(m).padStart(2, '0'))}:${toArNum(String(s).padStart(2, '0'))}`;
  };

  const startExam = () => {
    const pool = [];
    for (const m of materials) {
      if (!selectedMatIds.has(m.id)) continue;
      for (const es of m.essays || []) {
        if (onlyMaterialSource && es.source !== 'material') continue;
        pool.push({ ...es, materialId: m.id, materialTitle: m.title });
      }
    }
    // Fisher-Yates shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    examQuestions = pool.slice(0, Math.min(questionCount, pool.length));
    grades = {};
    revealed = {};
    secondsLeft = minutesLimit * 60;
    phase = 'running';
    paint();

    activeTimer = setInterval(() => {
      if (secondsLeft > 0) secondsLeft -= 1;
      if (timerEl) timerEl.textContent = formatClock(secondsLeft);
      if (secondsLeft <= 0) {
        clearExamTimer();
        finishExam();
      }
    }, 1000);
  };

  const finishExam = () => {
    clearExamTimer();
    for (const q of examQuestions) revealed[q.id] = true;
    phase = 'review';
    paint();
  };

  const saveSummary = () => {
    const vals = Object.values(grades);
    const mCount = vals.filter((v) => v === 'mastered').length;
    const pCount = vals.filter((v) => v === 'partial').length;
    const fCount = vals.filter((v) => v === 'missed').length;
    store.recordExam({
      date: new Date().toISOString(),
      total: examQuestions.length,
      mastered: mCount,
      partial: pCount,
      missed: fCount,
    });
  };

  const paint = () => {
    container.innerHTML = '';

    if (phase === 'setup') {
      container.appendChild(
        el('div', { className: 'section-head' }, [
          el('h1', { className: 'section-title', id: 'view-heading', tabindex: '-1', text: 'محاكاة الامتحان المقالي' }),
          el('span', { className: 'section-hint', text: 'تدرّب على الإجابة التحريرية مع مؤقّت ثم قارن إجابتك بالإجابة النموذجية' }),
        ])
      );

      const setupCard = el('div', { className: 'panel-card' });
      setupCard.appendChild(el('h2', { className: 'block-title', style: 'margin-bottom:10px;', text: 'إعداد جلسة الامتحان' }));

      setupCard.appendChild(el('p', { className: 'section-hint', style: 'margin-bottom:10px;', text: 'اختر المذكرات الداخلة في الامتحان:' }));
      const matChecks = el('div', { className: 'filter-pills', style: 'margin-bottom:16px;' });
      for (const m of materials) {
        const isOn = selectedMatIds.has(m.id);
        matChecks.appendChild(
          el('button', {
            type: 'button',
            className: `filter-pill ${isOn ? 'is-active' : ''}`,
            text: `${m.title} (${toArNum((m.essays || []).length)})`,
            onClick: () => {
              if (selectedMatIds.has(m.id) && selectedMatIds.size > 1) selectedMatIds.delete(m.id);
              else selectedMatIds.add(m.id);
              paint();
            },
          })
        );
      }
      setupCard.appendChild(matChecks);

      const row = el('div', { style: 'display:flex;flex-wrap:wrap;gap:14px;align-items:center;margin-bottom:16px;' }, [
        el('label', { style: 'display:flex;align-items:center;gap:8px;' }, [
          el('span', { text: 'عدد الأسئلة:' }),
          el(
            'select',
            {
              className: 'filter-pill',
              value: String(questionCount),
              onChange: (e) => { questionCount = Number(e.target.value); },
            },
            [3, 5, 8, 12, 16].map((n) =>
              el('option', { value: String(n), selected: n === questionCount, text: `${toArNum(n)} أسئلة` })
            )
          ),
        ]),
        el('label', { style: 'display:flex;align-items:center;gap:8px;' }, [
          el('span', { text: 'المدة الزمنية:' }),
          el(
            'select',
            {
              className: 'filter-pill',
              value: String(minutesLimit),
              onChange: (e) => { minutesLimit = Number(e.target.value); },
            },
            [15, 30, 45, 60, 90].map((n) =>
              el('option', { value: String(n), selected: n === minutesLimit, text: `${toArNum(n)} دقيقة` })
            )
          ),
        ]),
        el('button', {
          type: 'button',
          className: `filter-pill ${onlyMaterialSource ? 'is-active' : ''}`,
          text: 'أسئلة المذكرات الأصلية فقط',
          onClick: () => { onlyMaterialSource = !onlyMaterialSource; paint(); },
        }),
      ]);
      setupCard.appendChild(row);

      setupCard.appendChild(
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'بدء الامتحان الآن',
          onClick: startExam,
        })
      );
      container.appendChild(setupCard);

      const history = store.getExamHistory();
      if (history.length) {
        const histCard = el('div', { className: 'panel-card' }, [
          el('h3', { className: 'block-title', style: 'margin-bottom:10px;', text: 'سجل محاولاتك السابقة' }),
          el(
            'ul',
            { className: 'blk-list' },
            history.slice(0, 5).map((h) =>
              el('li', {
                text: `${toArNum(h.total)} أسئلة: أتقنتَ ${toArNum(h.mastered)} | جزئيًّا ${toArNum(h.partial)} | لم أتقن ${toArNum(h.missed)}`,
              })
            )
          ),
        ]);
        container.appendChild(histCard);
      }
      return;
    }

    // Running or Review header
    const drafts = store.getEssayDrafts();
    timerEl = el('span', { text: formatClock(secondsLeft) });

    const bar = el('div', { className: 'filter-bar' }, [
      el('div', { style: 'display:flex;align-items:center;gap:12px;flex-wrap:wrap;' }, [
        el('h1', { className: 'section-title', id: 'view-heading', tabindex: '-1', text: phase === 'running' ? 'جلسة الامتحان' : 'نتائج التصحيح الذاتي' }),
        el('span', { className: 'timer-pill' }, ['الوقت المتبقي: ', timerEl]),
      ]),
      el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [
        phase === 'running'
          ? el('button', { type: 'button', className: 'btn btn-primary', text: 'إنهاء وعرض الإجابات النموذجية', onClick: finishExam })
          : el('button', {
              type: 'button',
              className: 'btn btn-primary',
              text: 'حفظ النتيجة وجلسة جديدة',
              onClick: () => {
                saveSummary();
                phase = 'setup';
                paint();
              },
            }),
        el('button', {
          type: 'button',
          className: 'btn',
          text: 'العودة للإعداد',
          onClick: () => {
            clearExamTimer();
            phase = 'setup';
            paint();
          },
        }),
      ]),
    ]);
    container.appendChild(bar);

    if (phase === 'review') {
      const vals = Object.values(grades);
      const mC = vals.filter((v) => v === 'mastered').length;
      const pC = vals.filter((v) => v === 'partial').length;
      const fC = vals.filter((v) => v === 'missed').length;
      container.appendChild(
        el('div', { className: 'blk-callout', style: 'margin-bottom:18px;' }, [
          el('div', { className: 'blk-callout-title', text: 'ملخص تقييمك الذاتي' }),
          el('div', {
            text: `أتقنتُ: ${toArNum(mC)} | جزئيًّا: ${toArNum(pC)} | لم أتقن (تُضاف تلقائيًّا إلى مراجعة الصعب): ${toArNum(fC)}`,
          }),
        ])
      );
    }

    examQuestions.forEach((q, qi) => {
      const isRev = Boolean(revealed[q.id]);
      const g = grades[q.id];
      const card = el('article', { className: 'panel-card' });
      card.appendChild(
        el('div', { className: 'block-head' }, [
          el('div', { className: 'block-title-wrap' }, [
            el('span', { className: 'block-index', text: toArNum(qi + 1) }),
            el('span', { className: 'notebook-num', text: q.materialTitle }),
            q.source === 'material' ? el('span', { className: 'mini-tag is-read', text: 'من أسئلة المذكرة' }) : null,
          ]),
          el('a', {
            href: `#/m/${q.materialId}/${q.sectionId}`,
            className: 'section-hint',
            text: 'الرجوع للموضع ↗',
            onClick: (e) => { e.preventDefault(); clearExamTimer(); navigate(`/m/${q.materialId}/${q.sectionId}`); },
          }),
        ])
      );

      card.appendChild(el('h2', { className: 'block-title' }, renderInline(q.question)));

      const ta = el('textarea', {
        className: 'essay-textarea',
        placeholder: 'اكتب إجابتك هنا بالعربية قبل إظهار الإجابة النموذجية...',
        onInput: (e) => store.saveEssayDraft(q.id, e.target.value),
      });
      ta.value = drafts[q.id] || '';
      card.appendChild(ta);

      if (!isRev) {
        card.appendChild(
          el('div', { style: 'margin-top:12px;' }, [
            el('button', {
              type: 'button',
              className: 'btn',
              text: 'إظهار الإجابة النموذجية ونقاط التقييم',
              onClick: () => {
                revealed[q.id] = true;
                paint();
              },
            }),
          ])
        );
      } else {
        const modelBox = el('div', { className: 'blk-callout', style: 'margin-top:14px;' }, [
          el('div', { className: 'blk-callout-title', text: 'الإجابة النموذجية' }),
          el('p', { style: 'margin-bottom:10px;' }, renderInline(q.modelAnswer)),
          el('strong', { style: 'display:block;margin-bottom:4px;', text: 'النقاط الرئيسة المطلوبة في التصحيح:' }),
          el('ul', { className: 'blk-list' }, (q.keyPoints || []).map((kp) => el('li', {}, renderInline(kp)))),
        ]);
        card.appendChild(modelBox);

        const gradeAction = (val) => {
          grades[q.id] = val;
          if (val === 'missed') {
            store.setHard(q.id, {
              type: 'essay',
              materialId: q.materialId,
              materialTitle: q.materialTitle,
              title: q.question,
              refId: q.sectionId,
            }, true);
          } else if (val === 'mastered') {
            store.setHard(q.id, null, false);
          }
          paint();
        };

        card.appendChild(
          el('div', { className: 'rating-row' }, [
            el('button', {
              type: 'button',
              className: `rate-btn is-mastered ${g === 'mastered' ? 'is-selected' : ''}`,
              text: 'أتقنتُ',
              onClick: () => gradeAction('mastered'),
            }),
            el('button', {
              type: 'button',
              className: `rate-btn is-hesitant ${g === 'partial' ? 'is-selected' : ''}`,
              text: 'جزئيًّا',
              onClick: () => gradeAction('partial'),
            }),
            el('button', {
              type: 'button',
              className: `rate-btn is-missed ${g === 'missed' ? 'is-selected' : ''}`,
              text: 'لم أتقن (أضف للصعب)',
              onClick: () => gradeAction('missed'),
            }),
          ])
        );
      }

      container.appendChild(card);
    });
  };

  paint();
}
