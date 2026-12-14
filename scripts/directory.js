'use strict';
const catalog = JSON.parse(document.getElementById('catalog').textContent);
const projects = catalog.projects,
  selected = new Set();
let page = 0,
  volume = '';
const el = (id) => document.getElementById(id);
function node(tag, text) {
  const n = document.createElement(tag);
  if (text != null) n.textContent = text;
  return n;
}
function link(p) {
  const a = node('a', p.name);
  a.href = 'https://github.com/' + p.repo;
  return a;
}
const taskNames = {
  terminal: 'Terminal',
  desktop: 'Desktop & web',
  swarms: 'Agent swarms',
  loops: 'Loop runners',
  tasks: 'Task runners',
  infra: 'Infrastructure',
  assistants: 'Assistants',
  resting: 'Resting',
  adjacent: 'Agent SDKs',
};
function fill(id, options) {
  el(id).add(
    new Option(
      { category: 'Task', status: 'Activity', language: 'Language', feature: 'Feature' }[id],
      '',
    ),
  );
  for (const [v, label] of options) el(id).add(new Option(label, v));
}
fill(
  'category',
  Object.keys(catalog.categories).map((id) => [id, taskNames[id] || catalog.categories[id]]),
);
for (const key of ['status', 'language', 'feature']) {
  const values =
    key === 'feature' ? projects.flatMap((p) => p.features || []) : projects.map((p) => p[key]);
  fill(
    key,
    [...new Set(values.filter(Boolean))].sort().map((v) => [v, v]),
  );
}
function showComparison() {
  const picks = projects.filter((p) => selected.has(p.repo)),
    table = node('table'),
    head = node('tr');
  el('comparison').hidden = !picks.length;
  el('clearSelection').hidden = !picks.length;
  el('compareHint').hidden = !!picks.length;
  head.append(node('th', 'Measure'));
  for (const p of picks) {
    const th = node('th');
    const remove = node('button', 'Remove');
    remove.setAttribute('aria-label', 'Remove ' + p.name);
    remove.onclick = () => {
      selected.delete(p.repo);
      draw();
    };
    th.append(link(p), remove);
    head.append(th);
  }
  table.append(head);
  for (const [key, label] of Object.entries({
    category: 'Task',
    status: 'Activity',
    language: 'Language',
    stars: 'Stars',
    last_commit_at: 'Last commit',
    contributors: 'Contributors',
    top_author_share: 'Top author share',
    commits_90d: 'Commits in 90 days',
    latest_release_at: 'Latest release',
    releases_12m: 'Releases in 12 months',
    fetched_at: 'Snapshot date',
    license: 'License',
    features: 'Detected features',
  })) {
    const row = node('tr');
    row.append(node('th', label));
    for (const p of picks) {
      let v = p[key];
      if (key === 'category') v = catalog.categories[v];
      if (key === 'top_author_share' && v != null) v = Math.round(v * 100) + '%';
      if (Array.isArray(v)) v = v.join(', ');
      row.append(node('td', v == null || v === '' ? '—' : v));
    }
    table.append(row);
  }
  if (picks.length) {
    const columns = picks.map(issueMeasures);
    for (const key of Object.keys(columns[0])) {
      const row = node('tr');
      row.append(node('th', key));
      for (const column of columns) row.append(node('td', column[key]));
      table.append(row);
    }
  }
  // Narrow screens show the measure above its values. Label the values too
  // when the projects must wrap onto more than one line.
  if (picks.length > 2) {
    for (const row of table.querySelectorAll('tr')) {
      row.querySelectorAll('td').forEach((cell, i) => { cell.dataset.project = picks[i].name });
    }
  }
  el('comparison').replaceChildren(table);
}
const ranges = ['0', '1–9', '10–99', '100–999', '1k+', 'Unknown'];
function bucket(n) {
  if (n == null) return 'Unknown';
  if (n === 0) return '0';
  if (n < 10) return '1–9';
  if (n < 100) return '10–99';
  return n < 1000 ? '100–999' : '1k+';
}
function currentFilters() {
  return {
    category: el('category').value,
    status: el('status').value,
    language: el('language').value,
    feature: el('feature').value,
    volume,
    search: el('search').value.trim().toLowerCase(),
  };
}
function matches(p, f, omit) {
  if (omit !== 'story' && !stories.matches(p)) return false;
  if (omit !== 'map' && !projectMap.matches(p)) return false;
  for (const key of ['category', 'status', 'language']) {
    if (key !== omit && f[key] && p[key] !== f[key]) return false;
  }
  if (f.feature && !(p.features || []).includes(f.feature)) return false;
  if (omit !== 'volume' && f.volume && bucket(p.commits_90d) !== f.volume) return false;
  return (
    !f.search ||
    [p.repo, p.name, p.description, ...(p.features || [])].join(' ').toLowerCase().includes(f.search)
  );
}
function frequencies(rows, key) {
  const counts = new Map();
  for (const p of rows) {
    const value = key === 'volume' ? bucket(p.commits_90d) : p[key];
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return counts;
}

function icon(id) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const use = document.createElementNS(ns, 'use');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', '#' + id);
  svg.append(use);
  return svg;
}

function projectRow(p) {
  const row = node('tr');
  const select = node('input');
  select.type = 'checkbox';
  select.checked = selected.has(p.repo);
  select.disabled = !select.checked && selected.size >= 4;
  select.setAttribute('aria-label', 'Compare ' + p.name);
  select.onchange = () => {
    if (select.checked) selected.add(p.repo);
    else selected.delete(p.repo);
    const index = row.sectionRowIndex;
    draw();
    el('rows').rows[index].querySelector('input').focus({ preventScroll: true });
  };
  row.insertCell().append(select);
  const name = link(p);
  name.append(' ', icon('out'));
  row.insertCell().append(name);
  row.insertCell().textContent = p.description || '—';
  const dot = node('i');
  dot.className = 'dot';
  dot.style.background = colors[p.status];
  row.insertCell().append(dot, p.status);
  row.insertCell().textContent = p.language || '—';
  const stars = row.insertCell();
  stars.textContent = p.stars?.toLocaleString('en-US') ?? '—';
  stars.setAttribute('aria-label', stars.textContent + ' stars');
  const inspect = node('button');
  inspect.setAttribute('aria-label', 'Inspect ' + p.name);
  inspect.title = 'Inspect project';
  inspect.append(icon('arrow'));
  inspect.onclick = () => inspectProject(p);
  row.insertCell().append(inspect);
  return row;
}

function turnPage(index) {
  page = index;
  draw();
  el('viewTitle').focus({ preventScroll: true });
  el('workspace').scrollIntoView();
}
el('back').onclick = () => turnPage(page - 1);
el('next').onclick = () => turnPage(page + 1);
el('perPage').onchange = () => turnPage(0);

function drawRows(hits) {
  const pageSize = Number(el('perPage').value);
  const order = el('sort').value;
  hits.sort((a, b) => {
    const diff =
      order === 'name'
        ? 0
        : order === 'last_commit_at'
          ? (b[order] || '').localeCompare(a[order] || '')
          : (b[order] ?? -1) - (a[order] ?? -1);
    return diff || a.name.localeCompare(b.name) || a.repo.localeCompare(b.repo);
  });
  const pages = Math.ceil(hits.length / pageSize);
  page = Math.max(0, Math.min(page, pages - 1));
  const start = page * pageSize;
  const results = hits.slice(start, start + pageSize);
  el('rows').replaceChildren(...results.map(projectRow));
  el('empty').hidden = !!hits.length;
  el('page').textContent = hits.length
    ? start + 1 + '–' + (start + results.length) + ' of ' + projectCount(hits.length)
    : '';
  el('back').disabled = page === 0;
  el('next').disabled = page + 1 >= pages;
  const numbers = el('pages');
  numbers.replaceChildren();
  for (let i = 0; i < pages; i++) {
    if (i && i < pages - 1 && Math.abs(i - page) > 1) {
      if (i === 1 || i === page + 2) numbers.append(' … ');
      continue;
    }
    const b = node('button', i + 1);
    if (i === page) b.setAttribute('aria-current', 'page');
    b.onclick = () => turnPage(i);
    numbers.append(b);
  }
}
