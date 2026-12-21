'use strict';

const cache = new Map();
let activeRequest;
let search;

function text(value) {
  if (value == null) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function normalize(value) {
  return value.normalize('NFKC').replaceAll('臺', '台').toLowerCase();
}

async function loadChunk(dataset, number, signal) {
  const path = new URL('../data/' + dataset.id + '/' + number + '.json.gz', self.location);
  const version = dataset.contentVersion || dataset.sourceHash;
  if (version) path.searchParams.set('v', version.slice(0, 20));
  if (cache.has(path.href)) {
    const rows = cache.get(path.href);
    cache.delete(path.href);
    cache.set(path.href, rows);
    return rows;
  }
  const response = await fetch(path, { signal });
  if (!response.ok) throw new Error('無法讀取資料分段（HTTP ' + response.status + '）。');
  const bytes = await response.arrayBuffer();
  signal.throwIfAborted();
  const magic = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
  const stream = new Blob([bytes]).stream();
  const decoded = magic[0] === 31 && magic[1] === 139
    ? stream.pipeThrough(new DecompressionStream('gzip'))
    : stream;
  const rows = await new Response(decoded).json();
  signal.throwIfAborted();
  if (!Array.isArray(rows) || rows.length !== dataset.chunks[number]) {
    throw new Error('資料分段與索引不符。');
  }
  cache.set(path.href, rows);
  if (cache.size > 6) cache.delete(cache.keys().next().value);
  return rows;
}

function matcher(query, filters) {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  return row => {
    if (!filters.every(([index, value]) => text(row[index]).trim() === value)) return false;
    if (!terms.length) return true;
    const values = row.map(value => normalize(text(value)));
    return terms.every(term => values.some(value => value.includes(term)));
  };
}

async function browse(dataset, from, size, signal) {
  const rows = [];
  let offset = 0;
  for (const [index, length] of dataset.chunks.entries()) {
    if (offset >= from + size) break;
    if (offset + length > from) {
      const chunk = await loadChunk(dataset, index, signal);
      rows.push(...chunk.slice(Math.max(0, from - offset), from + size - offset));
    }
    offset += length;
  }
  return { rows, total: dataset.total, complete: true };
}

async function filtered(dataset, query, filters, from, size, signal, report) {
  const key = JSON.stringify([dataset.id, query, filters]);
  if (search?.key !== key) search = { key, chunk: 0, matches: [] };
  const state = search;
  const matches = state.matches;
  const match = matcher(query, filters);
  while (state.chunk < dataset.chunks.length && matches.length <= from + size) {
    const rows = await loadChunk(dataset, state.chunk, signal);
    signal.throwIfAborted();
    rows.forEach((row, index) => {
      if (match(row)) matches.push([state.chunk, index]);
    });
    state.chunk += 1;
    if (state.chunk % 12 === 0) report(state.chunk, dataset.chunks.length);
  }
  const rows = [];
  for (const [chunk, index] of matches.slice(from, from + size)) {
    rows.push((await loadChunk(dataset, chunk, signal))[index]);
  }
  return { rows, total: matches.length, complete: state.chunk === dataset.chunks.length };
}

function csvCell(value) {
  let content = text(value);
  if (typeof value !== 'number' && /^\s*[=+\-@]/.test(content)) content = "'" + content;
  return '"' + content.replaceAll('"', '""') + '"';
}

async function exportCsv(dataset, query, filters, signal, report) {
  const parts = ['\uFEFF', dataset.columns.map(csvCell).join(',') + '\r\n'];
  const match = matcher(query, filters);
  for (let index = 0; index < dataset.chunks.length; index++) {
    const rows = await loadChunk(dataset, index, signal);
    const lines = rows.filter(match).map(row =>
      dataset.columns.map((_, column) => csvCell(row[column])).join(',')
    );
    if (lines.length) parts.push(lines.join('\r\n') + '\r\n');
    if ((index + 1) % 12 === 0) report(index + 1, dataset.chunks.length);
  }
  return new Blob(parts, { type: 'text/csv;charset=utf-8' });
}

self.addEventListener('message', async ({ data }) => {
  activeRequest?.abort();
  if (data.action === 'cancel') return;
  const controller = new AbortController();
  activeRequest = controller;
  const { action, request, dataset, query, filters, page, size } = data;
  const { signal } = controller;
  const report = (done, count) => self.postMessage({ request, progress: [done, count] });
  try {
    let outcome;
    if (action === 'export') outcome = { csv: await exportCsv(dataset, query, filters, signal, report) };
    else if (query || filters.length) outcome = await filtered(dataset, query, filters, page * size, size, signal, report);
    else outcome = await browse(dataset, page * size, size, signal);
    if (!signal.aborted) self.postMessage({ request, ...outcome });
  } catch (error) {
    if (!signal.aborted) self.postMessage({ request, error: error.message });
  }
});
