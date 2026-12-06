// تدريبات القواعد التطبيقية (التصغير، النسب، الإعلال، الإبدال، الميزان)
import { fetchAllMaterials } from '../data.js';
import { el, renderInline } from '../render-blocks.js';
import { store, toArNum } from '../store.js';

const KIND_LABELS = {
  all: 'الكل',
  tasghir: 'التصغير',
  nisba: 'النسب',
  ilal: 'الإعلال',
  ibdal: 'الإبدال',
  wazn: 'الميزان الصرفي',
  other: 'تطبيقات صرفية',
};

export async function renderDrills(container, filterMatId, navigate) {
  const materials = await fetchAllMaterials();
  const activeMat = filterMatId || 'all';
  let activeKind = 'all';

  const allDrills = [];
  for (const m of materials) {
    if (activeMat !== 'all' && m.id !== activeMat) continue;
    for (const d of m.drills || []) {
      allDrills.push({ ...d, materialId: m.id, materialTitle: m.title });
    }
  }

  let curIdx = 0;
  let pickedOption = null;

  const paint = () => {
    container.innerHTML = '';
    const list = activeKind === 'all' ? allDrills : allDrills.filter((d) => d.kind === activeKind);
    const stats = store.getDrillMap();
    const solvedCount = list.filter((d) => stats[d.id]?.ok).length;

    container.appendChild(
      el('div', { className: 'section-head' }, [
        el('h1', { className: 'section-title', id: 'view-heading', tabindex: '-1', text: 'تدريبات القواعد التطبيقية' }),
        el('span', { className: 'section-hint', text: `أُجيب صحيحًا: ${toArNum(solvedCount)} من ${toArNum(list.length)}` }),
      ])
    );

    const matPills = el('div', { className: 'filter-pills' }, [
      el('button', {
        type: 'button',
        className: `filter-pill ${activeMat === 'all' ? 'is-active' : ''}`,
        text: 'جميع المذكرات',
        onClick: () => navigate('/drills'),
      }),
      ...materials
        .filter((m) => (m.drills || []).length > 0)
        .map((m) =>
          el('button', {
            type: 'button',
            className: `filter-pill ${activeMat === m.id ? 'is-active' : ''}`,
            text: m.title,
            onClick: () => navigate(`/drills/${m.id}`),
          })
        ),
    ]);

    const kindsPresent = ['all', ...new Set(allDrills.map((d) => d.kind))];
    const kindPills = el('div', { className: 'filter-pills' }, [
      ...kindsPresent.map((k) =>
        el('button', {
          type: 'button',
          className: `filter-pill ${activeKind === k ? 'is-active' : ''}`,
          text: KIND_LABELS[k] || k,
          onClick: () => {
            activeKind = k;
            curIdx = 0;
            pickedOption = null;
            paint();
          },
        })
      ),
    ]);

    container.appendChild(el('div', { className: 'filter-bar' }, [matPills, kindPills]));

    if (!list.length) {
      container.appendChild(el('div', { className: 'empty-box', text: 'لا توجد تدريبات مطابقة لهذا الاختيار.' }));
      return;
    }

    if (curIdx >= list.length) curIdx = 0;
    const d = list[curIdx];
    const answered = pickedOption !== null;

    const card = el('article', { className: 'panel-card' }, [
      el('div', { className: 'block-head' }, [
        el('div', { className: 'block-title-wrap' }, [
          el('span', { className: 'notebook-num', text: KIND_LABELS[d.kind] || d.kind }),
          el('span', { className: 'section-hint', text: `${d.materialTitle} • تمرين ${toArNum(curIdx + 1)} من ${toArNum(list.length)}` }),
        ]),
        el('a', {
          href: `#/m/${d.materialId}/${d.sectionId}`,
          className: 'section-hint',
          text: 'الرجوع للقاعدة ↗',
          onClick: (e) => { e.preventDefault(); navigate(`/m/${d.materialId}/${d.sectionId}`); },
        }),
      ]),
      el('h2', { className: 'block-title', style: 'margin-bottom:10px;' }, renderInline(d.prompt)),
    ]);

    const opts = el('div', { className: 'option-list' });
    for (const opt of d.options || []) {
      let cls = 'option-btn';
      if (answered) {
        if (opt === d.answer) cls += ' is-correct';
        else if (opt === pickedOption) cls += ' is-wrong';
      }
      opts.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: cls,
            disabled: answered,
            onClick: () => {
              pickedOption = opt;
              store.saveDrillResult(d.id, opt === d.answer);
              paint();
            },
          },
          [
            el('span', {}, renderInline(opt)),
            answered && opt === d.answer ? el('span', { text: '✓ الصواب' }) : null,
            answered && opt === pickedOption && opt !== d.answer ? el('span', { text: '✗' }) : null,
          ]
        )
      );
    }
    card.appendChild(opts);

    if (answered) {
      card.appendChild(
        el('div', { className: 'blk-callout', style: 'margin-top:14px;' }, [
          el('div', { className: 'blk-callout-title', text: pickedOption === d.answer ? 'أحسنت! التعليل:' : `الصواب: ${d.answer}` }),
          el('div', {}, renderInline(d.explanation)),
        ])
      );
    }

    card.appendChild(
      el('div', { style: 'display:flex;justify-content:space-between;margin-top:18px;gap:10px;' }, [
        el('button', {
          type: 'button',
          className: 'btn',
          text: '→ التمرين السابق',
          onClick: () => {
            curIdx = (curIdx - 1 + list.length) % list.length;
            pickedOption = null;
            paint();
          },
        }),
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: 'التمرين التالي ←',
          onClick: () => {
            curIdx = (curIdx + 1) % list.length;
            pickedOption = null;
            paint();
          },
        }),
      ])
    );

    container.appendChild(card);
  };

  paint();
}
