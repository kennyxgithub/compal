'use strict';

(() => {
  const element = id => document.getElementById(id);
  const { datasets, labels } = JSON.parse(element('static-datasets').textContent);
  const byId = new Map(datasets.map(dataset => [dataset.id, dataset]));
  const workerUrl = new URL('table-worker.js', document.querySelector('[data-open-data-script]').src);
  const directory = element('dataset-directory');
  const directoryInput = element('directory-input');
  const directoryResults = element('directory-status');
  const groups = [...directory.querySelectorAll('[data-dataset-group]')];
  const choices = [...directory.querySelectorAll('[data-dataset]')];
  const filterForm = element('filters');
  const filterFields = element('dataset-fields');
  const queryInput = element('query');
  const table = element('results-table');
  const tableRegion = element('table-region');
  const status = element('results-status');
  const exportStatus = element('export-status');
  const previous = element('page-prev');
  const next = element('page-next');
  const pageInfo = element('page-number');
  const download = element('export-csv');
  const displayCount = new Intl.NumberFormat('zh-TW');
  const size = 20;
  let worker;
  let dataset;
  let page = 0;
  let request = 0;
  let query = '';
  let filters = [];

  const create = (tag, text) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    return node;
  };
  const normalize = value => value.normalize('NFKC').replaceAll('臺', '台').toLowerCase();
  const numeric = value => displayCount.format(value);

  function filterDirectory() {
    const terms = normalize(directoryInput.value).trim().split(/\s+/).filter(Boolean);
    let matches = 0;
    for (const group of groups) {
      let visible = 0;
      for (const item of group.querySelectorAll('li')) {
        const name = normalize(item.textContent);
        item.hidden = !terms.every(term => name.includes(term));
        if (!item.hidden) visible++;
      }
      group.hidden = visible === 0;
      if (terms.length && visible) group.open = true;
      matches += visible;
    }
    directoryResults.textContent = terms.length ? '符合 ' + numeric(matches) + ' 個資料集' : '';
  }

  function officialLink(value) {
    if (typeof value !== 'string' || !/^https?:\/\/[^\s]+$/i.test(value)) return null;
    try {
      const link = create('a');
      link.href = new URL(value).href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      return link;
    } catch {
      return null;
    }
  }

  function labelValue(value) {
    if (typeof value === 'boolean') return value ? '是' : '否';
    return String(value ?? '');
  }

  function describe(value, depth = 0) {
    if (Array.isArray(value)) return value.map(item => describe(item, depth)).join('\n');
    if (value && typeof value === 'object') {
      return Object.entries(value).map(([key, item]) =>
        '  '.repeat(depth) + (Object.hasOwn(labels, key) ? labels[key] : key) + ' ' + describe(item, depth + 1)
      ).join('\n');
    }
    return labelValue(value);
  }

  function renderCell(value, index, row) {
    const cell = create('td');
    if (dataset.id === 'vendors' && index === 0 && row[1]) {
      const link = create('a', labelValue(value));
      const params = new URLSearchParams({ dataset: 'awards', q: String(row[1]) });
      link.href = '?' + params;
      link.title = '查詢此廠商的決標紀錄';
      cell.append(link);
      return cell;
    }
    const link = officialLink(value);
    if (link) {
      link.textContent = '開啟來源';
      link.title = value;
      cell.append(link);
    } else if (value != null && typeof value === 'object') {
      const details = create('details');
      details.append(create('summary', '查看明細'), create('pre', describe(value)));
      cell.append(details);
    } else {
      cell.textContent = labelValue(value) || '—';
    }
    return cell;
  }

  function renderRows(rows) {
    table.tBodies[0].replaceChildren(...rows.map(row => {
      const line = create('tr');
      line.append(...dataset.columns.map((_, index) => renderCell(row[index], index, row)));
      return line;
    }));
    tableRegion.hidden = rows.length === 0;
  }

  async function downloadOriginal(event, record, link, message) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (typeof DecompressionStream !== 'function') return;
    event.preventDefault();
    if (link.dataset.busy) return;
    link.dataset.busy = 'true';
    message.textContent = ' 正在準備原檔…';
    try {
      const response = await fetch(link.href);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const bytes = await response.arrayBuffer();
      const magic = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 2));
      const stream = new Blob([bytes]).stream();
      const original = magic[0] === 31 && magic[1] === 139
        ? stream.pipeThrough(new DecompressionStream('gzip')) : stream;
      const blob = await new Response(original).blob();
      if (record.byteCount && blob.size !== record.byteCount) throw new Error('檔案大小不符');
      const url = URL.createObjectURL(blob);
      const save = create('a');
      save.href = url;
      save.download = record.name;
      document.body.append(save);
      save.click();
      save.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      message.textContent = ' 原檔已準備完成。';
    } catch {
      message.textContent = ' 無法於瀏覽器解壓縮。';
      const compressed = create('a', '下載壓縮檔');
      compressed.href = link.href;
      compressed.download = record.name + '.gz';
      message.append(' ', compressed);
    } finally {
      delete link.dataset.busy;
    }
  }

  function showLinks() {
    const meta = element('dataset-meta');
    const info = [dataset.date && '資料日期 ' + dataset.date, dataset.license].filter(Boolean).join(' · ');
    meta.replaceChildren(...[info, dataset.note].filter(Boolean).map(item => create('p', item)));
    const downloads = element('dataset-downloads');
    downloads.replaceChildren(...dataset.links.map(record => {
      const link = record.local ? create('a') : officialLink(record.url);
      if (!link) return null;
      if (record.local) {
        link.href = '../' + record.url;
        link.download = record.name + (record.compressed ? '.gz' : '');
      }
      link.textContent = record.label;
      const item = create('li');
      item.append(link);
      if (record.local && record.compressed) {
        const message = create('span');
        message.setAttribute('role', 'status');
        link.addEventListener('click', event => downloadOriginal(event, record, link, message));
        item.append(message);
      }
      return item;
    }).filter(Boolean));
    const catalogEntry = /^catalog-(.+)$/.exec(dataset.id);
    if (catalogEntry) {
      const id = catalogEntry[1];
      const related = datasets.filter(item => item.id.startsWith('raw-' + id + '-') ||
        item.id === 'raw-' + id || item.id === 'metric-' + id || item.id === 'extra-' + id);
      if (related.length) {
        const details = create('details');
        details.append(create('summary', '可查詢的資料表（' + numeric(related.length) + '）'));
        const list = create('ul');
        list.className = 'downloads';
        for (const item of related) {
          const entry = create('li');
          const link = create('a', item.title);
          link.href = '?' + new URLSearchParams({ dataset: item.id });
          entry.append(link);
          list.append(entry);
        }
        details.append(list);
        meta.append(details);
      }
    }
  }

  function setFilters() {
    filterFields.replaceChildren(...dataset.filters.map(([index, values]) => {
      const label = create('label', dataset.columns[index]);
      label.className = 'field';
      const select = create('select');
      select.dataset.column = index;
      const all = create('option', '全部');
      all.value = '';
      select.append(all, ...values.map(value => {
        const option = create('option', value);
        option.value = value;
        return option;
      }));
      label.append(select);
      return label;
    }));
  }

  function showOutcome({ rows, total, complete }) {
    renderRows(rows);
    previous.disabled = page === 0;
    next.disabled = total <= (page + 1) * size;
    download.disabled = !rows.length;
    pageInfo.textContent = '第 ' + numeric(page + 1) + ' 頁' + (complete && total > 0 ? '／' + numeric(Math.ceil(total / size)) + ' 頁' : '');
    status.textContent = rows.length
      ? (complete ? '共 ' : '已找到至少 ') + numeric(total) + ' 筆，顯示第 ' + numeric(page * size + 1) + '–' + numeric(page * size + rows.length) + ' 筆。'
      : '查無符合條件的資料。';
    table.removeAttribute('aria-busy');
    tableRegion.scrollTop = 0;
  }

  function receive({ data }) {
    if (data.request !== request) return;
    if (data.progress) {
      const progress = numeric(data.progress[0]) + '／' + numeric(data.progress[1]) + ' 個分段';
      if (exportStatus.dataset.busy) exportStatus.textContent = '正在準備 CSV，已讀取 ' + progress + '。';
      else status.textContent = '正在搜尋，已讀取 ' + progress + '。';
    } else if (data.error) {
      if (exportStatus.dataset.busy) {
        exportStatus.textContent = data.error;
        delete exportStatus.dataset.busy;
        download.disabled = false;
      } else {
        status.textContent = data.error + ' 請重新查詢。';
        table.removeAttribute('aria-busy');
      }
    } else if (data.csv) {
      const link = create('a');
      const url = URL.createObjectURL(data.csv);
      link.href = url;
      link.download = dataset.id + '.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      exportStatus.textContent = 'CSV 已準備完成。';
      delete exportStatus.dataset.busy;
      download.disabled = false;
    } else showOutcome(data);
  }

  function dispatch(action) {
    if (!worker) {
      worker = new Worker(workerUrl);
      worker.addEventListener('message', receive);
      worker.addEventListener('error', () => {
        const exporting = Boolean(exportStatus.dataset.busy);
        (exporting ? exportStatus : status).textContent = '瀏覽器無法處理資料分段。請重新載入頁面。';
        if (exporting) download.disabled = false;
        delete exportStatus.dataset.busy;
        table.removeAttribute('aria-busy');
      });
    }
    worker.postMessage({ action, request: ++request, dataset, page, size, query, filters });
  }

  function loadPage() {
    renderRows([]);
    table.setAttribute('aria-busy', 'true');
    previous.disabled = next.disabled = download.disabled = true;
    pageInfo.textContent = '';
    delete exportStatus.dataset.busy;
    exportStatus.textContent = '';
    if (location.protocol === 'file:') {
      status.textContent = '以本機網站網址開啟本頁，即可讀取資料表及使用查詢。';
      table.removeAttribute('aria-busy');
      return;
    }
    status.textContent = '正在讀取資料…';
    try { dispatch('read'); }
    catch {
      status.textContent = '無法開啟瀏覽器端的查詢功能。';
      table.removeAttribute('aria-busy');
    }
  }

  function select(id, initialQuery = '') {
    const selection = byId.get(id);
    if (!selection) return;
    dataset = selection;
    if (worker) worker.postMessage({ action: 'cancel' });
    request++;
    choices.forEach(link => {
      if (link.dataset.dataset === id) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    element('dataset-title').textContent = dataset.title;
    showLinks();
    page = 0;
    query = initialQuery.trim();
    filters = [];
    queryInput.value = query;
    setFilters();
    const hasRows = dataset.total > 0;
    filterForm.hidden = !hasRows;
    element('table-actions').hidden = !hasRows;
    pageInfo.textContent = '';
    exportStatus.textContent = '';
    delete exportStatus.dataset.busy;
    const heading = table.tHead.rows[0];
    heading.replaceChildren(...dataset.columns.map(column => {
      const th = create('th', column);
      th.scope = 'col';
      return th;
    }));
    renderRows([]);
    table.removeAttribute('aria-busy');
    if (hasRows) loadPage();
    else status.textContent = dataset.links.length ? '可由上方連結取得資料。' : '本資料集目前沒有收錄明細。';
  }

  function fromLocation() {
    const params = new URL(location.href).searchParams;
    const id = params.get('dataset');
    select(byId.has(id) ? id : datasets[0].id, params.get('q') || '');
  }

  directoryInput.addEventListener('input', filterDirectory);
  directory.addEventListener('click', event => {
    const link = event.target.closest('[data-dataset]');
    if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (link.dataset.dataset !== dataset.id) {
      history.pushState(null, '', link.href);
      select(link.dataset.dataset);
    }
    element('dataset-title').focus();
  });
  window.addEventListener('popstate', fromLocation);
  filterForm.addEventListener('submit', event => {
    event.preventDefault();
    query = queryInput.value.trim();
    filters = [...filterFields.querySelectorAll('select')].filter(field => field.value)
      .map(field => [Number(field.dataset.column), field.value]);
    page = 0;
    loadPage();
  });
  element('reset-query').addEventListener('click', () => {
    filterForm.reset();
    filterForm.requestSubmit();
  });
  previous.addEventListener('click', () => { page--; loadPage(); });
  next.addEventListener('click', () => { page++; loadPage(); });
  download.addEventListener('click', () => {
    download.disabled = true;
    exportStatus.dataset.busy = 'true';
    exportStatus.textContent = '正在準備 CSV…';
    dispatch('export');
  });
  element('directory-tools').hidden = false;
  for (const link of document.querySelectorAll('[data-compressed-download]')) {
    const message = create('span');
    message.setAttribute('role', 'status');
    link.after(message);
    link.addEventListener('click', event => downloadOriginal(event, {
      name: link.dataset.originalName,
      byteCount: Number(link.dataset.originalBytes),
    }, link, message));
  }
  fromLocation();
})();
