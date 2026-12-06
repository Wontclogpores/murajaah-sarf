// بطاقات الحفظ بنظام لايتنر (٣ صناديق)
import { fetchAllMaterials } from '../data.js';
import { el, renderInline } from '../render-blocks.js';
import { store, toArNum } from '../store.js';

export async function renderFlashcards(container, filterMatId, navigate) {
  const materials = await fetchAllMaterials();
  const activeFilter = filterMatId || 'all';
  const leitner = store.getLeitnerMap();

  const pool = [];
  for (const m of materials) {
    if (activeFilter !== 'all' && m.id !== activeFilter) continue;
    for (const fc of m.flashcards || []) {
      const st = leitner[fc.id] || { box: 1, lastSeen: 0, rating: null };
      pool.push({ ...fc, materialId: m.id, materialTitle: m.title, box: st.box, rating: st.rating, lastSeen: st.lastSeen });
    }
  }

  // Prioritize box 1 (missed / new), then box 2, then box 3
  pool.sort((a, b) => a.box - b.box || a.lastSeen - b.lastSeen);

  let idx = 0;
  let flipped = false;

  const paint = () => {
    container.innerHTML = '';

    container.appendChild(
      el('div', { className: 'section-head' }, [
        el('h1', { className: 'section-title', id: 'view-heading', tabindex: '-1', text: 'بطاقات الحفظ والمصطلحات' }),
        el('span', { className: 'section-hint', text: 'البطاقات التي لم تتقنها تظهر أولًا لتتكرّر حتى تثبت' }),
      ])
    );

    // Filter bar
    const pills = el('div', { className: 'filter-pills' }, [
      el('button', {
        type: 'button',
        className: `filter-pill ${activeFilter === 'all' ? 'is-active' : ''}`,
        text: 'جميع المذكرات',
        onClick: () => navigate('/cards'),
      }),
      ...materials.map((m) =>
        el('button', {
          type: 'button',
          className: `filter-pill ${activeFilter === m.id ? 'is-active' : ''}`,
          text: m.title,
          onClick: () => navigate(`/cards/${m.id}`),
        })
      ),
    ]);
    container.appendChild(el('div', { className: 'filter-bar' }, [pills]));

    if (!pool.length) {
      container.appendChild(el('div', { className: 'empty-box', text: 'لا توجد بطاقات متاحة في هذا الاختيار.' }));
      return;
    }

    if (idx >= pool.length) idx = 0;
    const card = pool[idx];
    const boxLabels = { 1: 'للمراجعة المكثفة', 2: 'قيد التثبيت', 3: 'مُتقَنة' };

    const stage = el('div', { className: 'flash-stage' });
    stage.appendChild(
      el('div', { style: 'display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;' }, [
        el('span', { className: 'notebook-num', text: `${card.materialTitle} · ${boxLabels[card.box] || ''}` }),
        el('span', { className: 'section-hint', text: `بطاقة ${toArNum(idx + 1)} من ${toArNum(pool.length)}` }),
      ])
    );

    const stack = el('div', { className: 'card-stack' }, [
      el('div', { className: 'stack-layer stack-layer-2' }),
      el('div', { className: 'stack-layer' }),
      el(
        'button',
        {
          type: 'button',
          className: 'index-card',
          onClick: () => {
            flipped = !flipped;
            paint();
          },
        },
        [
          el('div', { className: 'index-card-top' }, [
            el('span', {
              className: `index-card-label ${flipped ? 'is-answer' : ''}`,
              text: flipped ? 'الإجابة' : 'السؤال / المصطلح',
            }),
            el('span', { className: 'section-hint', text: 'اضغط على البطاقة لقلبها' }),
          ]),
          el('div', { className: 'index-card-body' }, [
            el('div', { className: flipped ? '' : 'index-card-prompt' }, renderInline(flipped ? card.back : card.front)),
          ]),
          el('div', { className: 'index-card-top', style: 'padding-bottom:0;font-size:0.86rem;color:var(--muted);' }, [
            el('span', { text: flipped ? 'قيّم حفظك بالأسفل' : 'فكّر في الجواب ثم اقلب البطاقة' }),
          ]),
        ]
      ),
    ]);
    stage.appendChild(stack);

    stage.appendChild(
      el('div', { style: 'display:flex;justify-content:flex-end;margin-top:8px;' }, [
        el('a', {
          href: `#/m/${card.materialId}/${card.sectionId}`,
          className: 'section-hint',
          text: 'الرجوع للنص ↗',
          onClick: (e) => {
            e.preventDefault();
            navigate(`/m/${card.materialId}/${card.sectionId}`);
          },
        }),
      ])
    );

    const grade = (rating) => {
      const updated = store.rateCard(card.id, rating, {
        type: 'card',
        materialId: card.materialId,
        materialTitle: card.materialTitle,
        title: card.front,
        refId: card.sectionId,
      });
      card.box = updated.box;
      card.rating = updated.rating;
      flipped = false;
      idx = (idx + 1) % pool.length;
      paint();
    };

    stage.appendChild(
      el('div', { className: 'rating-row' }, [
        el('button', {
          type: 'button',
          className: `rate-btn is-mastered ${card.rating === 'mastered' ? 'is-selected' : ''}`,
          text: 'أتقنتُها',
          onClick: () => grade('mastered'),
        }),
        el('button', {
          type: 'button',
          className: `rate-btn is-hesitant ${card.rating === 'hesitant' ? 'is-selected' : ''}`,
          text: 'تردّدتُ',
          onClick: () => grade('hesitant'),
        }),
        el('button', {
          type: 'button',
          className: `rate-btn is-missed ${card.rating === 'missed' ? 'is-selected' : ''}`,
          text: 'لم أتقن (أضف للصعب)',
          onClick: () => grade('missed'),
        }),
      ])
    );

    stage.appendChild(
      el('div', { style: 'display:flex;justify-content:space-between;margin-top:16px;' }, [
        el('button', {
          type: 'button',
          className: 'btn',
          text: '→ البطاقة السابقة',
          onClick: () => {
            idx = (idx - 1 + pool.length) % pool.length;
            flipped = false;
            paint();
          },
        }),
        el('button', {
          type: 'button',
          className: 'btn',
          text: 'البطاقة التالية ←',
          onClick: () => {
            idx = (idx + 1) % pool.length;
            flipped = false;
            paint();
          },
        }),
      ])
    );

    container.appendChild(stage);
  };

  paint();
}
