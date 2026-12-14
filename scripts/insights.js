const colors = {
  Active: '#b5eb24',
  Recent: '#9687ff',
  Slow: '#ff681d',
  Stale: '#28dccc',
  Archived: '#ff63b1',
  Unavailable: '#ffca24',
  'Not fetched': '#aab3b3',
};
const taskColors = {
  terminal: '#c2f34b',
  desktop: '#a69afb',
  swarms: '#ff6a40',
  loops: '#45e4ce',
  tasks: '#ff96c9',
  infra: '#ffc843',
  assistants: '#68c9ff',
  resting: '#ffac72',
  adjacent: '#8ae59b',
};
function chartButton(key, value, label, css, f) {
  const button = node('button');
  button.className = css;
  button.dataset.key = key;
  button.dataset.value = value;
  button.setAttribute('aria-label', label);
  button.setAttribute('aria-pressed', f[key] === value);
  button.onclick = () => {
    const next = f[key] === value ? '' : value;
    if (key === 'volume') volume = next;
    else el(key).value = next;
    page = 0;
    draw();
    [...document.querySelectorAll('button[data-key]')]
      .find((b) => b.dataset.key === key && b.dataset.value === value)
      ?.focus();
  };
  return button;
}
// Give the entire matrix one tab stop. Moving between squares never changes filters.
function plotActivity(activity, status) {
  const band = el('band'),
    note = el('squareNote');
  band.replaceChildren();
  note.textContent = activity.length
    ? 'Select a square to inspect a project, or a status to filter.'
    : '';
  for (const [label, color] of Object.entries(colors)) {
    for (const project of activity.filter((p) => p.status === label)) {
      const square = node('button');
      square.style.background = color;
      if (status && label !== status) square.className = 'dim';
      const detail =
        project.name + ' · ' + label + ' · Last commit ' + (project.last_commit_at || 'unknown');
      square.setAttribute('aria-label', detail);
      square.tabIndex = band.childElementCount ? -1 : 0;
      square.onfocus = square.onpointerenter = () => {
        note.textContent = detail;
      };
      square.onclick = () => inspectProject(project);
      band.append(square);
    }
  }
  band.onkeydown = (event) => {
    const cols = getComputedStyle(band).gridTemplateColumns.split(' ').length;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = band.children[[...band.children].indexOf(event.target) + step];
    if (next) {
      event.target.tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
    }
  };
}
function charts(f) {
  // Each chart keeps its own alternatives visible while honoring all other filters.
  const cohort = (key) => projects.filter((p) => matches(p, f, key));
  const activity = cohort('status'),
    byStatus = frequencies(activity, 'status');
  const active = byStatus.get('Active') || 0;
  el('mixTotal').textContent = activity.length
    ? active +
      ' of ' +
      activity.length +
      ' projects were active in the last 30 days. Each square represents one project.' +
      (f.status ? ' Other activity groups are dimmed.' : '')
    : 'No projects match these filters.';
  el('band').style.setProperty('--size', activity.length > 200 ? '12px' : '22px');
  plotActivity(activity, f.status);
  el('legend').replaceChildren();
  for (const [value, color] of Object.entries(colors)) {
    const n = byStatus.get(value) || 0;
    if (!n && f.status !== value) continue;
    const share = n && n * 100 < activity.length ? '<1' : Math.round((100 * n) / (activity.length || 1));
    const b = chartButton('status', value, value + ': ' + n + ' projects, ' + share + ' percent', '', f);
    const dot = node('i');
    dot.className = 'dot';
    dot.style.background = color;
    b.append(dot, node('span', value), node('b', n + ' · ' + share + '%'));
    el('legend').append(b);
  }
  const dim = el('dimension').value,
    group = cohort(dim),
    counts = frequencies(group, dim);
  const ranked = [...counts]
    .filter(([value]) => value)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const displayed = ranked.slice(0, dim === 'category' ? 9 : 7);
  if (f[dim] && !displayed.some(([k]) => k === f[dim])) displayed.push([f[dim], counts.get(f[dim]) || 0]);
  el('rankNote').textContent =
    dim === 'category'
      ? 'Project count by task. Select a bar to filter.'
      : 'Top seven known languages by project count. Select a bar to filter.';
  el('ranking').replaceChildren();
  for (const [value, n] of displayed) {
    const label = dim === 'category' ? taskNames[value] || value : value;
    const b = chartButton(dim, value, label + ': ' + n + ' projects', 'bar-row', f),
      track = node('span'),
      bar = node('i');
    bar.style.background = taskColors[value] || '#969aff';
    track.className = 'track';
    bar.style.width = (100 * n) / (ranked[0]?.[1] || 1) + '%';
    track.append(bar);
    b.append(node('span', label), track, node('b', n));
    el('ranking').append(b);
  }
  if (!displayed.length) el('ranking').append(node('p', 'No matching projects.'));
  const volumes = cohort('volume');
  const measured = volumes
    .map((p) => p.commits_90d)
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const mid = Math.floor(measured.length / 2);
  const median = measured.length % 2 ? measured[mid] : (measured[mid - 1] + measured[mid]) / 2;
  el('medianVolume').textContent = measured.length
    ? 'Median: ' +
      median.toLocaleString('en-US') +
      ' commits across ' +
      measured.length +
      ' measured projects.'
    : 'No measured projects in this selection.';
  const byVolume = frequencies(volumes, 'volume'),
    peak = Math.max(1, ...byVolume.values());
  el('hist').replaceChildren();
  for (const value of ranges) {
    const n = byVolume.get(value) || 0,
      b = chartButton('volume', value, value + ' commits: ' + n + ' projects', 'bucket', f);
    const column = node('span'),
      bar = node('i');
    column.className = 'column';
    bar.style.height = (100 * n) / peak + '%';
    column.append(bar);
    b.append(node('b', n), column, node('span', value));
    el('hist').append(b);
  }
  el('volumeNote').textContent = volume
    ? 'Selected range: ' + volume + '. Select again to clear.'
    : 'Bar height shows project count. Unknown means no commit measurement.';
}
