// المقارنات: جداول الخلاف بين البصريين والكوفيين وآراء العلماء في جميع المذكرات
import { fetchAllMaterials } from '../data.js';
import { el, renderInline } from '../render-blocks.js';
import { toArNum } from '../store.js';

export async function renderCompare(container, navigate) {
  const materials = await fetchAllMaterials();
  let filterMat = 'all';

  const allComparisons = [];
  for (const m of materials) {
    for (const c of m.comparisons || []) {
      allComparisons.push({ ...c, materialId: m.id, materialTitle: m.title });
    }
  }

  const paint = () => {
    container.innerHTML = '';
    const shown = filterMat === 'all' ? allComparisons : allComparisons.filter((c) => c.materialId === filterMat);

    container.appendChild(
      el('div', { className: 'section-head' }, [
        el('h1', { className: 'section-title', id: 'view-heading', tabindex: '-1', text: 'المقارنات ومذاهب العلماء' }),
        el('span', { className: 'section-hint', text: `${toArNum(shown.length)} جدول مقارنة مستخرج من المذكرات` }),
      ])
    );

    const pills = el('div', { className: 'filter-pills' }, [
      el('button', {
        type: 'button',
        className: `filter-pill ${filterMat === 'all' ? 'is-active' : ''}`,
        text: 'كل المقارنات',
        onClick: () => { filterMat = 'all'; paint(); },
      }),
      ...materials
        .filter((m) => (m.comparisons || []).length > 0)
        .map((m) =>
          el('button', {
            type: 'button',
            className: `filter-pill ${filterMat === m.id ? 'is-active' : ''}`,
            text: m.title,
            onClick: () => { filterMat = m.id; paint(); },
          })
        ),
    ]);
    container.appendChild(el('div', { className: 'filter-bar' }, [pills]));

    if (!shown.length) {
      container.appendChild(el('div', { className: 'empty-box', text: 'لا توجد جداول مقارنة متاحة بعد.' }));
      return;
    }

    for (const cmp of shown) {
      const card = el('article', { className: 'panel-card' }, [
        el('div', { className: 'block-head' }, [
          el('div', { className: 'block-title-wrap' }, [
            el('span', { className: 'notebook-num', text: cmp.materialTitle }),
            el('h2', { className: 'block-title' }, renderInline(cmp.title)),
          ]),
          el('a', {
            href: `#/m/${cmp.materialId}/${cmp.sectionId}`,
            className: 'section-hint',
            text: 'الموضع في المذكرة ↗',
            onClick: (e) => { e.preventDefault(); navigate(`/m/${cmp.materialId}/${cmp.sectionId}`); },
          }),
        ]),
      ]);

      const wrap = el('div', { className: 'blk-table-wrap' });
      const table = el('table', { className: 'blk-table' });
      if (cmp.columns?.length) {
        table.appendChild(
          el('thead', {}, el('tr', {}, cmp.columns.map((col) => el('th', { scope: 'col' }, renderInline(col)))))
        );
      }
      const tbody = el(
        'tbody',
        {},
        (cmp.rows || []).map((r) =>
          el('tr', {}, [
            el('td', { style: 'font-weight:700;' }, renderInline(r.label)),
            ...(r.cells || []).map((cell) => el('td', {}, renderInline(cell))),
          ])
        )
      );
      table.appendChild(tbody);
      wrap.appendChild(table);
      card.appendChild(wrap);
      container.appendChild(card);
    }
  };

  paint();
}
