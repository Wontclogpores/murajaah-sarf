// اختبار الباب: أسئلة اختيار من متعدد لكل مذكرة مع التعليل
import { fetchAllMaterials } from '../data.js';
import { el, renderInline } from '../render-blocks.js';
import { store, toArNum } from '../store.js';

export async function renderQuiz(container, materialId, navigate) {
  const materials = await fetchAllMaterials();
  const activeId = materialId && materials.some((m) => m.id === materialId) ? materialId : materials[0]?.id;
  if (!activeId) {
    container.appendChild(el('div', { className: 'empty-box', text: 'لم تجهز المذكرات بعد.' }));
    return;
  }

  const mat = materials.find((m) => m.id === activeId);
  const scoresMap = store.getQuizMap();
  const saved = scoresMap[mat.id] || { answers: {}, correctMap: {}, correct: 0, total: mat.quiz?.length || 0 };

  container.appendChild(
    el('div', { className: 'section-head' }, [
      el('h1', { className: 'section-title', id: 'view-heading', tabindex: '-1', text: 'اختبار الباب' }),
      el('span', {
        className: 'section-hint',
        text: `النتيجة الحالية: ${toArNum(saved.correct || 0)} من ${toArNum(mat.quiz?.length || 0)}`,
      }),
    ])
  );

  // Material selector pills
  const pills = el('div', { className: 'filter-pills' }, [
    ...materials.map((m) =>
      el('button', {
        type: 'button',
        className: `filter-pill ${m.id === mat.id ? 'is-active' : ''}`,
        text: m.title,
        onClick: () => navigate(`/quiz/${m.id}`),
      })
    ),
  ]);

  container.appendChild(
    el('div', { className: 'filter-bar' }, [
      pills,
      el('button', {
        type: 'button',
        className: 'btn',
        text: 'إعادة الاختبار',
        onClick: () => {
          store.resetQuiz(mat.id);
          container.innerHTML = '';
          renderQuiz(container, mat.id, navigate);
        },
      }),
    ])
  );

  const questions = mat.quiz || [];
  for (let qi = 0; qi < questions.length; qi++) {
    const q = questions[qi];
    const picked = saved.answers?.[q.id];
    const answered = picked !== undefined;

    const card = el('article', { className: 'panel-card' });
    card.appendChild(
      el('div', { className: 'block-head' }, [
        el('div', { className: 'block-title-wrap' }, [
          el('span', { className: 'block-index', text: toArNum(qi + 1) }),
          el('h3', { className: 'block-title' }, renderInline(q.question)),
        ]),
        el('a', {
          href: `#/m/${mat.id}/${q.sectionId}`,
          className: 'section-hint',
          text: 'موضع القاعدة ↗',
          onClick: (e) => { e.preventDefault(); navigate(`/m/${mat.id}/${q.sectionId}`); },
        }),
      ])
    );

    const optWrap = el('div', { className: 'option-list' });
    (q.options || []).forEach((opt, oi) => {
      let cls = 'option-btn';
      if (answered) {
        if (oi === q.answer) cls += ' is-correct';
        else if (oi === picked) cls += ' is-wrong';
      }
      optWrap.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: cls,
            disabled: answered,
            onClick: () => {
              store.saveQuizAnswer(mat.id, q.id, oi, questions.length, oi === q.answer);
              container.innerHTML = '';
              renderQuiz(container, mat.id, navigate);
            },
          },
          [
            el('span', {}, renderInline(opt)),
            answered && oi === q.answer ? el('span', { text: '✓ الصواب' }) : null,
            answered && oi === picked && oi !== q.answer ? el('span', { text: '✗' }) : null,
          ]
        )
      );
    });
    card.appendChild(optWrap);

    if (answered) {
      card.appendChild(
        el('div', { className: 'blk-callout', style: 'margin-top:14px;' }, [
          el('div', { className: 'blk-callout-title', text: picked === q.answer ? 'إجابة صحيحة' : 'التعليل الصحيح' }),
          el('div', {}, renderInline(q.explanation)),
        ])
      );
    }

    container.appendChild(card);
  }
}
