// Each dot represents one project. Keep the category order fixed when the
// observation window changes, so that the extra active projects are visible.
const groups = Object.entries(catalog.categories)
  .map(([id, task]) => ({
    id,
    task,
    members: projects.filter((p) => p.category === id),
  }))
  .filter((g) => g.members.length)
  .sort((a, b) => b.members.length - a.members.length);

const taskIcons = {
  desktop: 'M3 4h18v12H3zM12 16v4m-4 0h8',
  terminal: 'M3 5l7 7-7 7m9 0h9',
  infra: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  swarms:
    'M9 6a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0M16 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0M10 9l-4 6m8-6 4 6',
  tasks: 'M2 6l2 2 4-5m3 3h11M2 15l2 2 4-5m3 3h11M11 20h7',
  assistants: 'M5 17l-1 5 6-3h3a9 8 0 1 0-8-2zM8 11h.1M12 11h.1M16 11h.1',
  loops: 'M3 10a9 9 0 0 1 17-2M20 3v5h-5m6 6a9 9 0 0 1-17 2m0 5v-5h5',
  resting: 'M20 16A10 10 0 0 1 9 3a9.5 9.5 0 1 0 11 13z',
  adjacent: 'M7 6l-5 6 5 6m10-12 5 6-5 6M14 3l-4 18',
};
const plates = new Map([...el('plates').content.children].map(img => [img.dataset.plate, img]));
const blurbs = {
  terminal: 'Split your terminal into parallel coding sessions and keep branches apart.',
  desktop: 'Watch agents work, review diffs and merge changes from a desktop or browser.',
  swarms: 'Give agents different roles and let them divide the work.',
  loops: 'Repeat a task until a test passes or a goal is met.',
  tasks: 'Turn an issue or a checklist into a job an agent can finish.',
  infra: 'Connect agents to sandboxes, memory and shared tools.',
  assistants: 'Start a conversation, schedule a task and pick up where you left off.',
  resting: 'Revisit the original watchlist and see which projects are active again.',
  adjacent: 'Build your own workflows with general-purpose agent frameworks.',
};

function drawCovers() {
  const counts = frequencies(projects, 'category');
  for (const [id,task] of Object.entries(catalog.categories)) {
    const count = counts.get(id);
    if (!count) continue;
    const a = node('a');
    a.href = '?category=' + encodeURIComponent(id) + '#directory';
    a.dataset.task = id;
    const art = node('div');
    art.className = 'cover';
    art.style.backgroundColor = taskColors[id] || '#bce6cd';
    const plate = plates.get(id);
    if (plate) art.append(plate.cloneNode());
    const line = node('div');
    line.className = 'cover-title';
    const stat = node('span',projectCount(count));
    stat.append(icon('arrow'));
    line.append(node('h2',taskNames[id] || task),stat);
    a.append(art,line,node('p',blurbs[id] || task));
    el('covers').append(a);
  }
}

// The closing overview always uses 30 days, independent of the dot chart's toggle.
function drawSummary() {
  const total = projects.length.toLocaleString('en-US');
  const active = projects.filter(p => p.status === 'Active').length;
  el('summaryActive').textContent = active.toLocaleString('en-US') + ' of ' + total + ' active in 30 days';
  el('summaryTotal').textContent = total;
  const largest = groups[0]?.members.length || 1;
  for (const {id, members, task} of groups) {
    const name = taskNames[id] || task;
    const n = members.filter(p => p.status === 'Active').length;
    const row = node('a');
    row.dataset.task = id;
    row.href = '?category=' + encodeURIComponent(id) + '#directory';
    row.setAttribute('aria-label', name + ': ' + n + ' of ' + members.length + ' active in 30 days. Browse category.');
    const bar = node('span');
    bar.className = 'summary-bar';
    bar.style.width = (100 * members.length / largest) + '%';
    const fill = node('i');
    fill.style.width = (100 * n / members.length) + '%';
    if (n && n < members.length) fill.className = 'partial';
    fill.style.backgroundColor = taskColors[id] || 'var(--mint)';
    bar.append(fill);
    row.append(node('strong', name), bar, node('b', n + '/' + members.length));
    el('summaryRows').append(row);
  }
}

function activityChart(days) {
  const active = (p) => p.status === 'Active' || (days === 90 && p.status === 'Recent');
  const n = projects.filter(active).length;
  el('answer').replaceChildren(
    node('strong', n),
    ' of ' + projects.length + ' projects had a commit in the last ' + days + ' days.',
  );
  for (const b of document.querySelectorAll('[data-days]'))
    b.setAttribute('aria-pressed', String(Number(b.dataset.days) === days));
  const items = el('taskRows');
  items.replaceChildren();
  const max = groups[0]?.members.length || 1;
  items.style.setProperty('--cols', Math.ceil(max / 3));
  items.style.setProperty('--small-cols', Math.ceil(max / 5));
  for (const { id, task, members } of groups) {
    const ordered = [...members].sort((a, b) => Number(active(b)) - Number(active(a)));
    const amount = ordered.filter(active).length;
    const row = node('a');
    row.href = '?category=' + encodeURIComponent(id) + '#directory';
    row.dataset.task = id;
    row.setAttribute(
      'aria-label',
      task +
        '. ' +
        amount +
        ' of ' +
        members.length +
        ' active within ' +
        days +
        ' days. Browse all ' +
        members.length +
        ' projects.',
    );
    const image = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    image.setAttribute('viewBox', '0 0 24 24');
    image.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(image.namespaceURI, 'path');
    path.setAttribute('d', taskIcons[id] || taskIcons.infra);
    image.append(path);
    image.classList.add('task-symbol');
    const strip = node('span');
    strip.className = 'strip';
    strip.setAttribute('aria-hidden', 'true');
    for (const project of ordered) {
      const pixel = node('i');
      if (active(project)) pixel.className = 'lit';
      pixel.title =
        project.name + ' · ' + project.status + ' · Last commit ' + (project.last_commit_at || 'unknown');
      strip.append(pixel);
    }
    const ratio = node('span');
    ratio.className = 'ratio';
    ratio.append(node('b', amount), ' / ' + members.length);
    row.append(image, node('b', taskNames[id] || task), strip, ratio, icon('arrow'));
    items.append(row);
  }
}
for (const button of document.querySelectorAll('[data-days]')) {
  button.onclick = () => activityChart(Number(button.dataset.days));
}
el('total').textContent = projects.length.toLocaleString('en-US');
el('snapshot').textContent = 'Metrics collected ' + catalog.snapshot + ' (UTC)';
if (location.protocol === 'file:') document.querySelector('footer a[download]').href = location.pathname;
document.addEventListener('keydown', (event) => {
  if (
    event.key !== '/' ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.target.matches('input, select, textarea') ||
    el('inspectDialog').open
  )
    return;
  event.preventDefault();
  if (view === 'commercial') {
    el('toolSearch').focus();
    return;
  }
  if (el('sky').hidden) navigate('directory');
  el('search').focus();
});

function projectCount(n) {
  return n.toLocaleString('en-US') + (n === 1 ? ' project' : ' projects');
}

const sections = ['explore', 'directory', 'projectMap', 'insights', 'changes', 'shortlist', 'commercial'];
let view;
function resetFilters() {
  page = 0;
  volume = '';
  projectMap.clear();
  stories.clear();
  for (const id of shareControls)
    el(id).value = id === 'sort' ? 'name' : id === 'dimension' ? 'category' : '';
}

// File URLs cannot replace their query string. Store the same parameters in
// the history entry so Back still works in the standalone download.
function writeLocation(push = false) {
  const query = viewParameters().toString();
  const url = new URL(location.href);
  if (url.protocol !== 'file:') url.search = query;
  url.hash = view === 'explore' ? '' : view;
  history[push ? 'pushState' : 'replaceState']({ query }, '', url);
}
function navigate(next, push = true) {
  const changed = view !== next;
  view = next;
  el('sky').hidden = view === 'changes' || view === 'commercial';
  el('sky').classList.toggle('home', view === 'explore');
  el('sky').classList.toggle('story-view',view === 'insights' || view === 'projectMap');
  for (const id of sections) el(id).hidden = id !== view;
  el('insights').hidden = view !== 'directory' && view !== 'insights';
  el('activityStory').hidden = view !== 'directory';
  el('pulseTitle').hidden = view !== 'insights';
  el('rhythm').hidden = view !== 'insights' || !catalog.months.length;
  el('storyBreakdown').hidden = view !== 'insights';
  el('sky').classList.toggle('directory-heading', ['directory','insights','projectMap'].includes(view));
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === '#' + (view === 'shortlist' ? 'directory' : view))
      a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  el('workspace').hidden = view === 'explore' || view === 'changes' || view === 'commercial';
  el('snapshot').hidden = view === 'commercial';
  el('exploreResults').hidden = view !== 'projectMap' && view !== 'insights';
  el('sort').hidden = view !== 'directory';
  el('compare').hidden = view === 'shortlist';
  el('controls').classList.toggle('compare-only', view === 'shortlist');
  if (view === 'explore') resetFilters();
  if (push && changed) writeLocation(true);
  draw();
  if (push) window.scrollTo(0, 0);
}
function loadView() {
  resetFilters();
  selected.clear();
  restoreView();
  const hash = location.hash.slice(1);
  const fallback = selected.size ? 'shortlist' : viewParameters('directory').size ? 'directory' : 'explore';
  navigate(sections.includes(hash) ? hash : fallback, false);
}

function draw() {
  if (view === 'commercial') {
    document.title = 'Commercial tools · Orchestration Atlas';
    commercial.render();
    writeLocation();
    return;
  }
  el('shareStatus').textContent = '';
  el('shareFallback').hidden = true;
  const f = currentFilters();
  const hits = projects.filter((p) => matches(p, f));
  const titles = {
    directory: taskNames[f.category] || 'Project directory',
    insights: 'Project insights',
    projectMap: 'Project map',
    shortlist: 'Compare projects',
  };
  document.title =
    (titles[view] || (view === 'changes' ? 'What changed?' : 'Explore')) + ' · Orchestration Atlas';
  el('viewTitle').textContent = titles[view] || '';
  const plate = plates.get(view === 'directory' ? f.category : view);
  el('taskArt').hidden = !plate;
  if (plate) el('taskArt').src = plate.src;
  el('count').textContent = projectCount(view === 'shortlist' ? selected.size : hits.length);
  el('exploreResults').firstChild.textContent = 'See ' + projectCount(hits.length) + ' in the directory';
  const mapFilter = projectMap.filterLabel();
  el('applied').hidden =
    view === 'shortlist' ||
    (!mapFilter && !stories.label() && !Object.values(f).some(Boolean) && el('sort').value === 'name');
  el('extraFilters').replaceChildren();
  if (volume)
    filterTag(volume + ' commits', () => {
      volume = '';
    });
  if (mapFilter) filterTag(mapFilter, () => projectMap.resetSelection());
  if (stories.label()) filterTag(stories.label(), () => stories.restore(''));
  if (view === 'directory' && !el('extraFilters').childElementCount)
    el('extraFilters').textContent = selected.size
      ? selected.size + ' of 4 selected for comparison'
      : 'Select up to four projects to compare.';
  if (view === 'directory') drawRows(hits);
  if (view === 'projectMap') projectMap.render(projects.filter((p) => matches(p, f, 'map')));
  if (view === 'insights' || view === 'directory') {
    charts(f);
    drawMaintenance(hits);
    if (view === 'insights') stories.render(projects.filter(p => matches(p, f, 'story')), hits);
  }
  if (view === 'shortlist') showComparison();
  el('compare').textContent = 'Compare (' + selected.size + ')';
  writeLocation();
}
function filterTag(label, remove) {
  const b = node('button', label + ' ×');
  b.setAttribute('aria-label', 'Clear ' + label);
  b.onclick = () => {
    remove();
    page = 0;
    draw();
  };
  el('extraFilters').append(b);
}

document.addEventListener('click', (event) => {
  const a = event.target.closest('a');
  if (!a || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
    return;
  const next = a.hash.slice(1);
  if (!sections.includes(next) || (!a.dataset.task && !a.getAttribute('href').startsWith('#'))) return;
  event.preventDefault();
  if (a.dataset.task) {
    resetFilters();
    el('category').value = a.dataset.task;
  }
  navigate(next);
});
window.addEventListener('popstate', loadView);
for (const id of ['category', 'status', 'language', 'feature', 'sort']) {
  el(id).onchange = () => {
    page = 0;
    draw();
  };
}
el('search').oninput = () => {
  page = 0;
  if (view === 'explore' || view === 'changes' || view === 'shortlist') navigate('directory');
  else draw();
};
el('find').onsubmit = (event) => {
  event.preventDefault();
  navigate('directory');
};
projectMap.onChange = () => {
  page = 0;
  draw();
};
el('reset').onclick = () => {
  resetFilters();
  draw();
};
el('compare').onclick = () => navigate('shortlist');
el('clearSelection').onclick = () => {
  selected.clear();
  navigate('directory');
};
el('shareView').onclick = copyView;
el('dimension').onchange = draw;
drawCovers();
drawSummary();
activityChart(30);
loadView();
