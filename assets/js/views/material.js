// صفحة المادة: خريطة ذهنية تفاعلية + عرض النص الكامل + أزرار قرأتُ وصعب
import { fetchMaterial, flattenSections } from '../data.js';
import { el, renderBlock } from '../render-blocks.js';
import { store, toArNum } from '../store.js';
import { buildMindMap } from './mindmap.js';

function openSectionModal(mat, sec, onRefresh) {
  const dlg = document.getElementById('reader-dialog');
  if (!dlg) return;
  const titleEl = dlg.querySelector('#dialog-title');
  const bodyEl = dlg.querySelector('#dialog-body');
  titleEl.textContent = sec.title;
  bodyEl.innerHTML = '';

  const isRead = store.isSectionRead(sec.id);
  const isHard = store.isHard(sec.id);

  const controls = el('div', { className: 'block-controls', style: 'margin-bottom: 14px;' }, [
    el('button', {
      type: 'button',
      className: 'mini-toggle read-btn',
      'aria-pressed': String(isRead),
      text: isRead ? '✓ قرأتُ هذا القسم' : 'قرأتُ هذا القسم',
      onClick: (e) => {
        const next = store.toggleSectionRead(sec.id);
        e.currentTarget.setAttribute('aria-pressed', String(next));
        e.currentTarget.textContent = next ? '✓ قرأتُ هذا القسم' : 'قرأتُ هذا القسم';
        onRefresh();
      },
    }),
    el('button', {
      type: 'button',
      className: 'mini-toggle hard-btn',
      'aria-pressed': String(isHard),
      text: isHard ? '★ مُعلَّم صعب' : 'تحديد كصعب',
      onClick: (e) => {
        const next = store.toggleHard(sec.id, {
          type: 'section',
          materialId: mat.id,
          materialTitle: mat.title,
          title: sec.title,
          refId: sec.id,
        });
        e.currentTarget.setAttribute('aria-pressed', String(next));
        e.currentTarget.textContent = next ? '★ مُعلَّم صعب' : 'تحديد كصعب';
        onRefresh();
      },
    }),
  ]);
  bodyEl.appendChild(controls);

  if (sec.pages) {
    bodyEl.appendChild(el('div', { className: 'block-pages', style: 'display:inline-block;margin-bottom:12px;', text: sec.pages }));
  }

  const flow = el('div', { className: 'content-flow' });
  for (const blk of sec.blocks || []) flow.appendChild(renderBlock(blk));
  bodyEl.appendChild(flow);

  if (sec.children?.length) {
    const chWrap = el('div', { className: 'child-sections' });
    for (const ch of sec.children) {
      const chBox = el('div', {}, [
        el('h4', { className: 'blk-h', text: ch.title }),
        el('div', { className: 'content-flow' }, (ch.blocks || []).map(renderBlock)),
      ]);
      chWrap.appendChild(chBox);
    }
    bodyEl.appendChild(chWrap);
  }

  dlg.showModal();
}

export async function renderMaterial(container, materialId, activeSectionId, navigate) {
  const mat = await fetchMaterial(materialId);
  const flat = flattenSections(mat.sections);
  const readMap = store.getReadMap();
  const hardMap = store.getHardMap();

  const readCount = flat.filter((s) => readMap[s.id]).length;
  const hardInMat = flat.filter((s) => hardMap[s.id]).length;
  let currentActiveId = activeSectionId && flat.some((s) => s.id === activeSectionId) ? activeSectionId : flat[0]?.id;

  const rerender = () => {
    container.innerHTML = '';
    renderMaterial(container, materialId, currentActiveId, navigate);
  };

  // Top breadcrumb & quick links to practice this material
  const navActions = el('div', { className: 'filter-bar' }, [
    el('div', { style: 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;' }, [
      el('a', {
        href: '#/',
        className: 'btn',
        text: '→ الرئيسية',
        onClick: (e) => { e.preventDefault(); navigate('/'); },
      }),
      el('span', { className: 'notebook-num', text: `المذكرة ${toArNum(mat.order)}` }),
      el('span', { className: 'section-hint', text: `${toArNum(readCount)}/${toArNum(flat.length)} مقروء` }),
    ]),
    el('div', { className: 'filter-pills' }, [
      el('a', {
        href: `#/cards/${mat.id}`,
        className: 'filter-pill',
        text: `البطاقات (${toArNum(mat.flashcards?.length || 0)})`,
        onClick: (e) => { e.preventDefault(); navigate(`/cards/${mat.id}`); },
      }),
      el('a', {
        href: `#/quiz/${mat.id}`,
        className: 'filter-pill',
        text: `اختبار الباب (${toArNum(mat.quiz?.length || 0)})`,
        onClick: (e) => { e.preventDefault(); navigate(`/quiz/${mat.id}`); },
      }),
      mat.drills?.length
        ? el('a', {
            href: `#/drills/${mat.id}`,
            className: 'filter-pill',
            text: `تدريبات (${toArNum(mat.drills.length)})`,
            onClick: (e) => { e.preventDefault(); navigate(`/drills/${mat.id}`); },
          })
        : null,
    ]),
  ]);
  container.appendChild(navActions);

  // Material Header Sheet
  const matHeader = el('section', { className: 'desk-header' }, [
    el('div', {}, [
      el('div', { className: 'desk-kicker', text: `${mat.book}${mat.author ? '، ' + mat.author : ''}` }),
      el('h1', { className: 'desk-title', id: 'view-heading', tabindex: '-1', text: mat.title }),
      el('p', { className: 'desk-desc', text: `نطاق المقرر: ${mat.scope}` }),
    ]),
    el('div', { className: 'desk-stats' }, [
      el('div', { className: 'stat-card' }, [
        el('span', { className: 'stat-num', text: `${toArNum(readCount)}/${toArNum(flat.length)}` }),
        el('span', { className: 'stat-label', text: 'أقسام مقروءة' }),
      ]),
      el('div', { className: 'stat-card' }, [
        el('span', { className: 'stat-num is-accent', text: toArNum(hardInMat) }),
        el('span', { className: 'stat-label', text: 'مواضع صعبة' }),
      ]),
    ]),
  ]);
  container.appendChild(matHeader);

  // Interactive Mind Map for this material
  container.appendChild(
    el('div', { className: 'section-head' }, [
      el('h2', { className: 'section-title', text: 'الخريطة الذهنية للمذكرة' }),
      el('span', { className: 'section-hint', text: 'اضغط على أي فرع لقراءة نصه الكامل مباشرة' }),
    ])
  );

  const handleSelectNode = (node) => {
    currentActiveId = node.id;
    const isNarrow = window.matchMedia('(max-width: 959px)').matches;
    if (isNarrow) {
      openSectionModal(mat, node, rerender);
    } else {
      const target = document.getElementById(`sec-${node.id}`);
      if (target) {
        document.querySelectorAll('.section-card.is-active-node').forEach((n) => n.classList.remove('is-active-node'));
        target.classList.add('is-active-node');
        target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      }
      document.querySelectorAll('.tree-node-btn, .tree-child-btn, .toc-item-btn').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.secId === node.id);
      });
    }
  };

  container.appendChild(
    buildMindMap({
      rootTitle: mat.title,
      rootSub: mat.scope,
      nodes: mat.sections || [],
      activeId: currentActiveId,
      onSelect: handleSelectNode,
    })
  );

  // Split Reader Workspace (TOC Sidebar on desktop + Full Verbatim Notebook Sheet)
  const workspace = el('div', { className: 'material-workspace has-split' });

  // TOC Sidebar
  const toc = el('aside', { className: 'toc-sidebar', 'aria-label': 'فهرس الأقسام' }, [
    el('h3', { className: 'section-title', style: 'font-size:1.05rem;', text: 'فهرس الأقسام' }),
  ]);
  const tocList = el('div', { className: 'toc-list' });
  const addTocItems = (list, isChild = false) => {
    for (const s of list || []) {
      const isRead = Boolean(readMap[s.id]);
      const isHard = Boolean(hardMap[s.id]);
      tocList.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: `toc-item-btn ${isChild ? 'is-child' : ''} ${currentActiveId === s.id ? 'is-active' : ''}`,
            dataset: { secId: s.id },
            onClick: () => {
              const target = document.getElementById(`sec-${s.id}`);
              if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }
            },
          },
          [
            el('span', { text: s.title }),
            el('span', { className: 'branch-tags' }, [
              isRead ? el('span', { className: 'mini-tag is-read', text: '✓' }) : null,
              isHard ? el('span', { className: 'mini-tag is-hard', text: 'صعب' }) : null,
            ]),
          ]
        )
      );
      if (s.children?.length) addTocItems(s.children, true);
    }
  };
  addTocItems(mat.sections, false);
  toc.appendChild(tocList);
  workspace.appendChild(toc);

  // Full Reader Sheet
  const sheet = el('div', { className: 'notebook-sheet' });
  const sheetHead = el('div', { className: 'sheet-header' }, [
    el('div', {}, [
      el('h2', { className: 'section-title', text: 'النص الكامل للمذكرة' }),
      el('span', { className: 'section-hint', text: 'مرتَّب حسب صفحات المذكرة الأصلية دون اختصار' }),
    ]),
    hardInMat > 0
      ? el('div', { className: 'bookmark-ribbon', text: `${toArNum(hardInMat)} صعب` })
      : null,
  ]);
  sheet.appendChild(sheetHead);

  const ruled = el('div', { className: 'ruled-sections' });

  let secCounter = 0;
  function renderSectionArticle(sec, isChild = false) {
    if (!isChild) secCounter += 1;
    const isRead = store.isSectionRead(sec.id);
    const isHard = store.isHard(sec.id);

    const art = el('article', {
      id: `sec-${sec.id}`,
      className: `section-card ${currentActiveId === sec.id ? 'is-active-node' : ''}`,
    });

    const head = el('div', { className: 'block-head' }, [
      el('div', { className: 'block-title-wrap' }, [
        !isChild ? el('span', { className: 'block-index', text: toArNum(secCounter) }) : null,
        el(isChild ? 'h4' : 'h3', { className: 'block-title', text: sec.title }),
        sec.pages ? el('span', { className: 'block-pages', text: sec.pages }) : null,
      ]),
      el('div', { className: 'block-controls' }, [
        el('button', {
          type: 'button',
          className: 'mini-toggle read-btn',
          'aria-pressed': String(isRead),
          text: isRead ? '✓ قرأتُ' : 'قرأتُ',
          onClick: () => {
            store.toggleSectionRead(sec.id);
            rerender();
          },
        }),
        el('button', {
          type: 'button',
          className: 'mini-toggle hard-btn',
          'aria-pressed': String(isHard),
          text: isHard ? '★ صعب' : 'تحديد كصعب',
          onClick: () => {
            store.toggleHard(sec.id, {
              type: 'section',
              materialId: mat.id,
              materialTitle: mat.title,
              title: sec.title,
              refId: sec.id,
            });
            rerender();
          },
        }),
      ]),
    ]);
    art.appendChild(head);

    const flow = el('div', { className: 'content-flow' });
    for (const blk of sec.blocks || []) {
      flow.appendChild(renderBlock(blk));
    }
    art.appendChild(flow);

    if (sec.children?.length) {
      const chWrap = el('div', { className: 'child-sections' });
      for (const ch of sec.children) {
        chWrap.appendChild(renderSectionArticle(ch, true));
      }
      art.appendChild(chWrap);
    }

    return art;
  }

  for (const s of mat.sections || []) {
    ruled.appendChild(renderSectionArticle(s, false));
  }
  sheet.appendChild(ruled);
  workspace.appendChild(sheet);
  container.appendChild(workspace);

  if (activeSectionId) {
    requestAnimationFrame(() => {
      const target = document.getElementById(`sec-${activeSectionId}`);
      if (target) target.scrollIntoView({ behavior: 'auto', block: 'start' });
    });
  }
}
