#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const materialsDir = path.join(rootDir, 'data', 'materials');
const indexPath = path.join(rootDir, 'data', 'index.json');

const EXPECTED_IDS = [
  'nasha',
  'mumti',
  'thamanini',
  'shafiya',
  'lamiya',
  'halabiyyat',
  'sibawayh',
  'insaf',
];

const BAD_CHARS_RE = /[\u0000\uFB50-\uFDFF\uFE70-\uFEFF]/;
const VALID_BLOCKS = new Set(['p', 'h', 'list', 'table', 'verse', 'callout', 'definition', 'quote']);
const VALID_DRILL_KINDS = new Set(['tasghir', 'nisba', 'ilal', 'ibdal', 'wazn', 'other']);

function checkText(str, loc, errors) {
  if (typeof str !== 'string') {
    errors.push(`${loc}: expected string, got ${typeof str}`);
    return;
  }
  if (BAD_CHARS_RE.test(str)) {
    errors.push(`${loc}: contains forbidden presentation-form or null character`);
  }
}

function collectSections(sections, map, errors, prefix) {
  if (!Array.isArray(sections)) {
    errors.push(`${prefix}: sections must be an array`);
    return;
  }
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    const loc = `${prefix}.sections[${i}]`;
    if (!s || typeof s !== 'object') {
      errors.push(`${loc}: must be object`);
      continue;
    }
    if (!s.id || typeof s.id !== 'string') errors.push(`${loc}: missing id`);
    else if (map.has(s.id)) errors.push(`${loc}: duplicate section id '${s.id}'`);
    else map.set(s.id, s);

    checkText(s.title, `${loc}.title`, errors);
    if (s.pages !== undefined) checkText(s.pages, `${loc}.pages`, errors);

    if (!Array.isArray(s.blocks)) {
      errors.push(`${loc}: blocks must be array`);
    } else {
      for (let bIdx = 0; bIdx < s.blocks.length; bIdx++) {
        const b = s.blocks[bIdx];
        const bloc = `${loc}.blocks[${bIdx}]`;
        if (!b || !VALID_BLOCKS.has(b.type)) {
          errors.push(`${bloc}: invalid block type '${b?.type}'`);
          continue;
        }
        if (b.type === 'p' || b.type === 'h') checkText(b.text, `${bloc}.text`, errors);
        if (b.type === 'list') {
          if (!Array.isArray(b.items)) errors.push(`${bloc}.items must be array`);
          else b.items.forEach((it, j) => checkText(it, `${bloc}.items[${j}]`, errors));
        }
        if (b.type === 'table') {
          if (b.caption !== undefined) checkText(b.caption, `${bloc}.caption`, errors);
          if (!Array.isArray(b.head)) errors.push(`${bloc}.head must be array`);
          else b.head.forEach((h, j) => checkText(h, `${bloc}.head[${j}]`, errors));
          if (!Array.isArray(b.rows)) errors.push(`${bloc}.rows must be array`);
          else b.rows.forEach((r, rj) => {
            if (!Array.isArray(r)) errors.push(`${bloc}.rows[${rj}] must be array`);
            else r.forEach((c, cj) => checkText(c, `${bloc}.rows[${rj}][${cj}]`, errors));
          });
        }
        if (b.type === 'verse') {
          if (!Array.isArray(b.lines) || b.lines.length < 2) errors.push(`${bloc}.lines must have >=2 strings`);
          else b.lines.forEach((ln, j) => checkText(ln, `${bloc}.lines[${j}]`, errors));
          if (b.note !== undefined) checkText(b.note, `${bloc}.note`, errors);
        }
        if (b.type === 'callout') {
          if (b.title !== undefined) checkText(b.title, `${bloc}.title`, errors);
          checkText(b.text, `${bloc}.text`, errors);
        }
        if (b.type === 'definition') {
          checkText(b.term, `${bloc}.term`, errors);
          checkText(b.text, `${bloc}.text`, errors);
        }
        if (b.type === 'quote') {
          checkText(b.text, `${bloc}.text`, errors);
          if (b.by !== undefined) checkText(b.by, `${bloc}.by`, errors);
        }
      }
    }
    if (s.children !== undefined) {
      collectSections(s.children, map, errors, loc);
    }
  }
}

function validateFile(id, enforceAll) {
  const fpath = path.join(materialsDir, `${id}.json`);
  if (!fs.existsSync(fpath)) {
    return { exists: false, errors: enforceAll ? [`Missing ${fpath}`] : [] };
  }
  const errors = [];
  let data;
  try {
    const raw = fs.readFileSync(fpath, 'utf8');
    if (raw.charCodeAt(0) === 0xFEFF) errors.push(`${id}: UTF-8 BOM detected`);
    data = JSON.parse(raw);
  } catch (e) {
    return { exists: true, errors: [`${id}: JSON parse error: ${e.message}`] };
  }

  for (const field of ['id', 'title', 'book', 'author', 'scope', 'sourceFile']) {
    checkText(data[field], `${id}.${field}`, errors);
  }
  if (data.id !== id) errors.push(`${id}: data.id '${data.id}' !== '${id}'`);
  if (typeof data.order !== 'number') errors.push(`${id}.order must be number`);

  const sectionMap = new Map();
  collectSections(data.sections, sectionMap, errors, id);
  if (sectionMap.size === 0) errors.push(`${id}: zero sections`);

  const seenIds = new Set(sectionMap.keys());
  const regId = (itemId, loc) => {
    if (!itemId || typeof itemId !== 'string') errors.push(`${loc}: missing id`);
    else if (seenIds.has(itemId)) errors.push(`${loc}: duplicate id '${itemId}'`);
    else seenIds.add(itemId);
  };
  const checkRef = (secId, loc) => {
    if (!secId || !sectionMap.has(secId)) errors.push(`${loc}: unknown sectionId '${secId}'`);
  };

  const fc = Array.isArray(data.flashcards) ? data.flashcards : [];
  if (fc.length < 15) errors.push(`${id}: flashcards count ${fc.length} < 15`);
  fc.forEach((c, i) => {
    const loc = `${id}.flashcards[${i}]`;
    regId(c.id, loc);
    checkText(c.front, `${loc}.front`, errors);
    checkText(c.back, `${loc}.back`, errors);
    checkRef(c.sectionId, loc);
  });

  const es = Array.isArray(data.essays) ? data.essays : [];
  if (es.length < 8) errors.push(`${id}: essays count ${es.length} < 8`);
  es.forEach((e, i) => {
    const loc = `${id}.essays[${i}]`;
    regId(e.id, loc);
    checkText(e.question, `${loc}.question`, errors);
    checkText(e.modelAnswer, `${loc}.modelAnswer`, errors);
    if (!Array.isArray(e.keyPoints) || e.keyPoints.length === 0) errors.push(`${loc}.keyPoints empty`);
    else e.keyPoints.forEach((k, j) => checkText(k, `${loc}.keyPoints[${j}]`, errors));
    if (!['material', 'generated'].includes(e.source)) errors.push(`${loc}.source invalid '${e.source}'`);
    checkRef(e.sectionId, loc);
  });

  const qz = Array.isArray(data.quiz) ? data.quiz : [];
  if (qz.length < 10) errors.push(`${id}: quiz count ${qz.length} < 10`);
  qz.forEach((q, i) => {
    const loc = `${id}.quiz[${i}]`;
    regId(q.id, loc);
    checkText(q.question, `${loc}.question`, errors);
    if (!Array.isArray(q.options) || q.options.length < 3) errors.push(`${loc}.options < 3`);
    else q.options.forEach((o, j) => checkText(o, `${loc}.options[${j}]`, errors));
    if (typeof q.answer !== 'number' || q.answer < 0 || q.answer >= (q.options?.length ?? 0)) {
      errors.push(`${loc}.answer out of range`);
    }
    checkText(q.explanation, `${loc}.explanation`, errors);
    checkRef(q.sectionId, loc);
  });

  const dr = Array.isArray(data.drills) ? data.drills : [];
  dr.forEach((d, i) => {
    const loc = `${id}.drills[${i}]`;
    regId(d.id, loc);
    if (!VALID_DRILL_KINDS.has(d.kind)) errors.push(`${loc}.kind invalid '${d.kind}'`);
    checkText(d.prompt, `${loc}.prompt`, errors);
    checkText(d.answer, `${loc}.answer`, errors);
    if (!Array.isArray(d.options) || d.options.length < 2) errors.push(`${loc}.options < 2`);
    else d.options.forEach((o, j) => checkText(o, `${loc}.options[${j}]`, errors));
    checkText(d.explanation, `${loc}.explanation`, errors);
    checkRef(d.sectionId, loc);
  });

  const cmp = Array.isArray(data.comparisons) ? data.comparisons : [];
  cmp.forEach((c, i) => {
    const loc = `${id}.comparisons[${i}]`;
    regId(c.id, loc);
    checkText(c.title, `${loc}.title`, errors);
    if (!Array.isArray(c.columns) || c.columns.length < 2) errors.push(`${loc}.columns < 2`);
    else c.columns.forEach((col, j) => checkText(col, `${loc}.columns[${j}]`, errors));
    if (!Array.isArray(c.rows) || c.rows.length === 0) errors.push(`${loc}.rows empty`);
    else c.rows.forEach((r, rj) => {
      checkText(r.label, `${loc}.rows[${rj}].label`, errors);
      if (!Array.isArray(r.cells)) errors.push(`${loc}.rows[${rj}].cells must be array`);
      else r.cells.forEach((cell, cj) => checkText(cell, `${loc}.rows[${rj}].cells[${cj}]`, errors));
    });
    checkRef(c.sectionId, loc);
  });

  return {
    exists: true,
    errors,
    meta: {
      id: data.id,
      order: data.order,
      title: data.title,
      book: data.book,
      author: data.author,
      scope: data.scope,
      counts: {
        sections: sectionMap.size,
        flashcards: fc.length,
        essays: es.length,
        quiz: qz.length,
        drills: dr.length,
        comparisons: cmp.length,
      },
    },
  };
}

const args = process.argv.slice(2);
const idArgs = args.filter(a => !a.startsWith('--'));
const targetIds = idArgs.length ? idArgs : EXPECTED_IDS;
const allowPartial = args.includes('--partial');

let allErrors = [];
const indexList = [];

for (const id of targetIds) {
  const res = validateFile(id, !allowPartial);
  if (!res.exists) {
    if (!allowPartial) allErrors.push(...res.errors);
    continue;
  }
  if (res.errors.length) {
    console.error(`FAIL ${id} (${res.errors.length} errors):`);
    res.errors.slice(0, 20).forEach(e => console.error(`  - ${e}`));
    allErrors.push(...res.errors);
  } else {
    const c = res.meta.counts;
    console.log(`OK   ${id}: ${c.sections} sec | ${c.flashcards} fc | ${c.essays} es | ${c.quiz} qz | ${c.drills} dr | ${c.comparisons} cmp`);
    indexList.push(res.meta);
  }
}

if (indexList.length) {
  indexList.sort((a, b) => a.order - b.order);
  fs.writeFileSync(indexPath, JSON.stringify({ materials: indexList }, null, 2) + '\n', 'utf8');
  console.log(`Wrote ${indexPath} (${indexList.length} materials)`);
}

if (allErrors.length) process.exit(1);
