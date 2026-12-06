// Reusable size-aware RTL Mind Map component (Tree on wide container, collapsible outline on narrow)
import { el } from '../render-blocks.js';
import { store, toArNum } from '../store.js';

export function buildMindMap({ rootTitle, rootSub, nodes, activeId, onSelect }) {
  const shell = el('div', { className: 'mindmap-shell' });
  const readMap = store.getReadMap();
  const hardMap = store.getHardMap();

  // Desktop RTL horizontal branching tree
  const treeWrap = el('div', { className: 'mindmap-tree-wrap' });
  const tree = el('div', { className: 'rtl-tree' });
  tree.appendChild(
    el('div', { className: 'tree-root' }, [
      el('div', { className: 'tree-root-title', text: rootTitle }),
      rootSub ? el('div', { className: 'tree-root-sub', text: rootSub }) : null,
    ])
  );

  const branches = el('div', { className: 'tree-branches' });
  for (const n of nodes) {
    const isRead = Boolean(readMap[n.id]);
    const isHard = Boolean(hardMap[n.id]);
    const isAct = activeId === n.id;
    const item = el('div', { className: 'tree-branch-item' });
    const btn = el(
      'button',
      {
        type: 'button',
        className: `tree-node-btn ${isAct ? 'is-active' : ''} ${isHard ? 'is-hard' : ''}`,
        dataset: { secId: n.id },
        onClick: () => onSelect(n),
      },
      [
        el('span', { text: n.title }),
        el('span', { className: 'branch-tags' }, [
          n.badge ? el('span', { className: 'mini-tag is-read', text: n.badge }) : null,
          isRead ? el('span', { className: 'mini-tag is-read', text: 'قرأتُ' }) : null,
          isHard ? el('span', { className: 'mini-tag is-hard', text: 'صعب' }) : null,
        ]),
      ]
    );
    item.appendChild(btn);

    if (n.children?.length) {
      const childList = el('div', { className: 'tree-children' });
      for (const ch of n.children) {
        const chAct = activeId === ch.id;
        childList.appendChild(
          el('button', {
            type: 'button',
            className: `tree-child-btn ${chAct ? 'is-active' : ''}`,
            dataset: { secId: ch.id },
            text: ch.title,
            onClick: () => onSelect(ch),
          })
        );
      }
      item.appendChild(childList);
    }
    branches.appendChild(item);
  }
  tree.appendChild(branches);
  treeWrap.appendChild(tree);
  shell.appendChild(treeWrap);

  // Mobile / Narrow container collapsible outline
  const outlineWrap = el('div', { className: 'mindmap-outline-wrap' });
  for (const n of nodes) {
    const isRead = Boolean(readMap[n.id]);
    const isHard = Boolean(hardMap[n.id]);
    if (n.children?.length) {
      const det = el('details', { className: 'outline-group', open: activeId === n.id });
      det.appendChild(
        el('summary', { className: 'outline-summary' }, [
          el('span', { text: n.title }),
          el('span', { className: 'branch-tags' }, [
            el('span', { className: 'mini-tag is-read', text: `${toArNum(n.children.length)} فروع` }),
            isHard ? el('span', { className: 'mini-tag is-hard', text: 'صعب' }) : null,
          ]),
        ])
      );
      const body = el('div', { className: 'outline-body' });
      body.appendChild(
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          text: `فتح: ${n.title}`,
          onClick: () => onSelect(n),
        })
      );
      for (const ch of n.children) {
        body.appendChild(
          el('button', {
            type: 'button',
            className: 'tree-child-btn',
            text: ch.title,
            onClick: () => onSelect(ch),
          })
        );
      }
      det.appendChild(body);
      outlineWrap.appendChild(det);
    } else {
      outlineWrap.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: `tree-node-btn ${activeId === n.id ? 'is-active' : ''} ${isHard ? 'is-hard' : ''}`,
            onClick: () => onSelect(n),
          },
          [
            el('span', { text: n.title }),
            el('span', { className: 'branch-tags' }, [
              n.badge ? el('span', { className: 'mini-tag is-read', text: n.badge }) : null,
              isRead ? el('span', { className: 'mini-tag is-read', text: 'قرأتُ' }) : null,
              isHard ? el('span', { className: 'mini-tag is-hard', text: 'صعب' }) : null,
            ]),
          ]
        )
      );
    }
  }
  shell.appendChild(outlineWrap);

  return shell;
}
