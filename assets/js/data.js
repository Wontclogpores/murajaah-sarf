// Fetch and cache material JSON files with relative paths (safe on GitHub Pages subpaths)
const cache = {
  index: null,
  materials: new Map(),
};

export async function fetchIndex() {
  if (cache.index) return cache.index;
  const res = await fetch('./data/index.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  cache.index = await res.json();
  return cache.index;
}

export async function fetchMaterial(id) {
  if (cache.materials.has(id)) return cache.materials.get(id);
  const res = await fetch(`./data/materials/${encodeURIComponent(id)}.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  cache.materials.set(id, data);
  return data;
}

export async function fetchAllMaterials() {
  const idx = await fetchIndex();
  const list = await Promise.all(idx.materials.map((m) => fetchMaterial(m.id)));
  return list.sort((a, b) => a.order - b.order);
}

export function flattenSections(sections, acc = []) {
  for (const s of sections || []) {
    acc.push(s);
    if (s.children?.length) flattenSections(s.children, acc);
  }
  return acc;
}
