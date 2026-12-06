// الرئيسية: لوحة المقررات الثمانية + الخريطة الذهنية الجامعة
import { fetchIndex, fetchAllMaterials, flattenSections } from '../data.js';
import { el } from '../render-blocks.js';
import { store, toArNum } from '../store.js';
import { buildMindMap } from './mindmap.js';

export async function renderHome(container, navigate) {
  const idx = await fetchIndex();
  const materials = await fetchAllMaterials();
  const readMap = store.getReadMap();
  const hardCount = store.getHardCount();

  let totalSections = 0;
  let totalRead = 0;

  const enriched = materials.map((m) => {
    const flat = flattenSections(m.sections);
    const readN = flat.filter((s) => readMap[s.id]).length;
    totalSections += flat.length;
    totalRead += readN;
    const pct = flat.length ? Math.round((readN / flat.length) * 100) : 0;
    return { mat: m, flat, readN, pct };
  });

  const overallPct = totalSections ? Math.round((totalRead / totalSections) * 100) : 0;

  // Desk Header
  const header = el('section', { className: 'desk-header' }, [
    el('div', {}, [
      el('div', { className: 'desk-kicker', text: 'المراجعة الشاملة قبل الامتحان' }),
      el('h1', { className: 'desk-title', tabindex: '-1', id: 'view-heading', text: 'دفتر المدارسة في علم الصرف' }),
      el('p', {
        className: 'desk-desc',
        text: 'المذكرات الثماني كاملة بالنص والتشكيل والجداول والشواهد، مع خرائط ذهنية تفاعلية وبطاقات حفظ واختبارات ومحاكاة للامتحان المقالي.',
      }),
    ]),
    el('div', { className: 'desk-visual-wrap' }, [
      el('img', {
        className: 'desk-cover-img',
        src: './assets/img/home-cover.webp',
        alt: 'رسم توضيحي لمكتب مطالعة وكتب صرفية دافئة',
        width: 170,
        height: 118,
        fetchpriority: 'high',
        onerror: (e) => { e.currentTarget.style.display = 'none'; },
      }),
      el('div', { className: 'desk-stats' }, [
        el('div', { className: 'stat-card' }, [
          el('span', { className: 'stat-num', text: `${toArNum(overallPct)}٪` }),
          el('span', { className: 'stat-label', text: 'نسبة الإنجاز' }),
        ]),
        el('div', { className: 'stat-card' }, [
          el('span', { className: 'stat-num', text: `${toArNum(totalRead)}/${toArNum(totalSections)}` }),
          el('span', { className: 'stat-label', text: 'أقسام مقروءة' }),
        ]),
        el('div', { className: 'stat-card' }, [
          el('span', { className: 'stat-num is-accent', text: toArNum(hardCount) }),
          el('span', { className: 'stat-label', text: 'في مراجعة الصعب' }),
        ]),
      ]),
    ]),
  ]);

  container.appendChild(header);

  // 8 Materials Grid
  container.appendChild(
    el('div', { className: 'section-head' }, [
      el('h2', { className: 'section-title', text: 'المذكرات المقررة' }),
      el('span', {
        className: 'section-hint',
        text: `${toArNum(idx.materials.length)} مذكرات، اختر أي مذكرة لقراءتها كاملة`,
      }),
    ])
  );

  const grid = el('div', { className: 'notebooks-grid' });
  for (const { mat, flat, readN, pct } of enriched) {
    const card = el('article', { className: 'notebook-card' }, [
      el('div', {}, [
        el('div', { className: 'notebook-top' }, [
          el('span', { className: 'notebook-num', text: `المذكرة ${toArNum(mat.order)}` }),
          el('span', { className: 'notebook-scope', text: mat.scope || '' }),
        ]),
        el('h3', { className: 'notebook-title', text: mat.title }),
        el('div', { className: 'notebook-author', text: `${mat.book}${mat.author ? '، ' + mat.author : ''}` }),
      ]),
      el('div', { className: 'notebook-meta' }, [
        el('div', { className: 'progress-row' }, [
          el('span', { text: `${toArNum(readN)} من ${toArNum(flat.length)} أقسام` }),
          el('strong', { text: `${toArNum(pct)}٪` }),
        ]),
        el('div', { className: 'progress-track' }, [
          el('div', { className: 'progress-fill', style: `width: ${pct}%` }),
        ]),
        el(
          'a',
          {
            className: 'notebook-cta',
            href: `#/m/${mat.id}`,
            onClick: (e) => {
              e.preventDefault();
              navigate(`/m/${mat.id}`);
            },
          },
          [
            el('span', { text: 'فتح المذكرة والخريطة' }),
            el('span', { text: '←' }),
          ]
        ),
      ]),
    ]);
    grid.appendChild(card);
  }
  container.appendChild(grid);

  // Global Mind Map across all materials -> top sections
  container.appendChild(
    el('div', { className: 'section-head' }, [
      el('h2', { className: 'section-title', text: 'الخريطة الذهنية الجامعة للمقرر' }),
      el('span', { className: 'section-hint', text: 'اضغط على أي باب أو فرع للانتقال مباشرة إلى نصه' }),
    ])
  );

  const globalNodes = materials.map((m) => ({
    id: `mat-${m.id}`,
    materialId: m.id,
    title: `${toArNum(m.order)}. ${m.title}`,
    badge: `${toArNum(flattenSections(m.sections).length)} أقسام`,
    children: (m.sections || []).map((s) => ({
      id: s.id,
      materialId: m.id,
      sectionId: s.id,
      title: s.title,
    })),
  }));

  container.appendChild(
    buildMindMap({
      rootTitle: 'مقرر علم الصرف',
      rootSub: `${toArNum(materials.length)} مذكرات • ${toArNum(totalSections)} قسمًا`,
      nodes: globalNodes,
      activeId: null,
      onSelect: (node) => {
        if (node.sectionId) navigate(`/m/${node.materialId}/${node.sectionId}`);
        else navigate(`/m/${node.materialId}`);
      },
    })
  );
}
