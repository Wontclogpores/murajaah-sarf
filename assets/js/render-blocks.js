// Safe DOM renderer for material content blocks (escapes everything, supports **bold** and ==highlight==)

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'className') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'dataset' && typeof v === 'object') {
      for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = dv;
    } else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of Array.isArray(children) ? children : [children]) {
    if (c === null || c === undefined || c === false) continue;
    node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}

export function renderInline(text) {
  const frag = document.createDocumentFragment();
  if (!text) return frag;
  const re = /(\*\*[^*]+\*\*|==[^=]+==)/g;
  let last = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      frag.appendChild(document.createTextNode(text.slice(last, m.index)));
    }
    const token = m[0];
    if (token.startsWith('**')) {
      frag.appendChild(el('strong', { text: token.slice(2, -2) }));
    } else if (token.startsWith('==')) {
      frag.appendChild(el('mark', { className: 'blk-mark', text: token.slice(2, -2) }));
    }
    last = re.lastIndex;
  }
  if (last < text.length) {
    frag.appendChild(document.createTextNode(text.slice(last)));
  }
  return frag;
}

export function renderBlock(block) {
  switch (block.type) {
    case 'p':
      return el('p', { className: 'blk-p' }, renderInline(block.text));

    case 'h':
      return el('h4', { className: 'blk-h' }, renderInline(block.text));

    case 'list': {
      const tag = block.ordered ? 'ol' : 'ul';
      return el(
        tag,
        { className: 'blk-list' },
        (block.items || []).map((item) => el('li', {}, renderInline(item)))
      );
    }

    case 'table': {
      const wrap = el('div', { className: 'blk-table-wrap' });
      if (block.caption) {
        wrap.appendChild(el('div', { className: 'blk-table-caption' }, renderInline(block.caption)));
      }
      const table = el('table', { className: 'blk-table' });
      if (block.head?.length) {
        const tr = el(
          'tr',
          {},
          block.head.map((h) => el('th', { scope: 'col' }, renderInline(h)))
        );
        table.appendChild(el('thead', {}, tr));
      }
      const tbody = el(
        'tbody',
        {},
        (block.rows || []).map((row) =>
          el(
            'tr',
            {},
            row.map((cell) => el('td', {}, renderInline(cell)))
          )
        )
      );
      table.appendChild(tbody);
      wrap.appendChild(table);
      return wrap;
    }

    case 'verse': {
      const box = el('div', { className: 'blk-verse' });
      box.appendChild(
        el(
          'div',
          { className: 'blk-verse-lines' },
          (block.lines || []).map((ln) => el('div', {}, renderInline(ln)))
        )
      );
      if (block.note) {
        box.appendChild(el('div', { className: 'blk-verse-note' }, renderInline(block.note)));
      }
      return box;
    }

    case 'callout': {
      const isWarn = block.variant === 'warning';
      const box = el('aside', { className: `blk-callout ${isWarn ? 'is-warning' : ''}` });
      if (block.title) {
        box.appendChild(el('div', { className: 'blk-callout-title' }, renderInline(block.title)));
      }
      box.appendChild(el('div', {}, renderInline(block.text)));
      return box;
    }

    case 'definition':
      return el('div', { className: 'blk-definition' }, [
        el('span', { className: 'blk-def-term' }, renderInline(block.term + ':')),
        renderInline(block.text),
      ]);

    case 'quote': {
      const bq = el('blockquote', { className: 'blk-quote' }, [renderInline(block.text)]);
      if (block.by) {
        bq.appendChild(el('footer', { className: 'blk-quote-by' }, renderInline('— ' + block.by)));
      }
      return bq;
    }

    default:
      return el('p', { className: 'blk-p', text: block.text || '' });
  }
}
