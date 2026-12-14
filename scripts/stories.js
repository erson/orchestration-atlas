// A single story selection follows the reader to the directory and the map.
// Other controls always apply. Each breakdown keeps its own alternatives visible.
const stories = (() => {
  const months = catalog.months;
  const fmt = (n) => n.toLocaleString('en-US');
  const short = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
  const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 0 });
  const labelMonth = (m) => short.format(new Date(m + '-01T00:00:00Z')) + ' ' + m.slice(0, 4);
  const known = (p) => Array.isArray(p.monthly);
  const full = (p) => known(p) && p.monthly.length === months.length && p.monthly.every(Number.isFinite);
  const working = (p) => p.monthly.filter((n) => n > 0).length;
  const runs = [
    ['steady', 'Every month', (p) => full(p) && working(p) === months.length],
    ['regular', '3–5 months', (p) => full(p) && working(p) >= 3 && working(p) < months.length],
    ['occasional', '1–2 months', (p) => full(p) && working(p) > 0 && working(p) < 3],
    ['quiet', 'No commits', (p) => full(p) && !working(p)],
    ['partial', 'Newer projects', (p) => known(p) && !full(p)],
    ['unknown', 'No history', (p) => !known(p)],
  ];
  const topics = [
    {
      title: 'Who carries the work?',
      note: 'Share of human contributions by the busiest contributor. Bots and unlinked accounts are excluded. Percentages are rounded.',
      parts: [
        ['solo', '100% from one author', (p) => p.top_author_share === 1],
        ['led', '50% to under 100%', (p) => p.top_author_share >= 0.5 && p.top_author_share < 1],
        ['shared', 'Under 50%', (p) => Number.isFinite(p.top_author_share) && p.top_author_share < 0.5],
        ['unmeasured', 'No share recorded', (p) => !Number.isFinite(p.top_author_share)],
      ],
    },
    {
      title: 'How often do they ship?',
      note: 'Published GitHub releases in the past 12 months, including pre-releases. Git tags alone do not count.',
      parts: [
        ['frequent', '12 or more', (p) => p.releases_12m >= 12],
        ['some', '1–11 releases', (p) => p.releases_12m > 0 && p.releases_12m < 12],
        ['none', 'No releases', (p) => p.releases_12m === 0],
        ['unreported', 'Unknown', (p) => !Number.isFinite(p.releases_12m)],
      ],
    },
    {
      title: 'Who answers reports?',
      note: 'A reply means a human maintainer responded within seven days. Only sampled external reports with known outcomes count.',
      parts: [
        ['all', 'All sampled reports', (p) => p.issues?.answered > 0 && p.issues.unanswered === 0],
        ['mixed', 'Some reports', (p) => p.issues?.answered > 0 && p.issues.unanswered > 0],
        ['missed', 'No replies in a week', (p) => p.issues?.answered === 0 && p.issues.unanswered > 0],
        ['unsampled', 'No known outcomes', (p) => !(p.issues?.answered || p.issues?.unanswered)],
      ],
    },
  ];
  const windows = months.map((m, i) => [m, 'Commits in ' + labelMonth(m), (p) => p.monthly?.[i] > 0]);
  const choices = [...windows, ...runs, ...topics.flatMap((t) => t.parts)];
  let segment = null,
    measure = 'projects';
  function restore(key, unit = measure) {
    segment = choices.find((c) => c[0] === key) || null;
    measure = unit === 'commits' ? 'commits' : 'projects';
  }
  function choose(key) {
    restore(segment?.[0] === key ? '' : key);
    page = 0;
    draw();
    const buttons = el('insights').querySelectorAll('[data-segment]');
    [...buttons].find((b) => b.dataset.segment === key)?.focus({ preventScroll: true });
  }
  function action(key, label, n) {
    const button = node('button');
    button.dataset.segment = key;
    button.setAttribute('aria-pressed', String(segment?.[0] === key));
    button.setAttribute('aria-label', label + ' · ' + fmt(n) + ' projects');
    button.disabled = !n && segment?.[0] !== key;
    button.onclick = () => choose(key);
    return button;
  }
  const palette = ['#acdf29', '#a390ff', '#ff8457', '#50d6c8', '#ffc758', '#d6d9d7'];
  function drawGroups(host, parts, rows) {
    const fragment = document.createDocumentFragment();
    parts.forEach(([key, label, test], i) => {
      const n = rows.filter(test).length;
      const button = action(key, label, n);
      const rail = node('span'),
        fill = node('i');
      fill.style.width = (100 * n) / (rows.length || 1) + '%';
      fill.style.background = palette[i];
      rail.append(fill);
      button.append(node('span', label), node('b', fmt(n)), rail);
      fragment.append(button);
    });
    host.replaceChildren(fragment);
  }

  function renderMonths(rows) {
    const totals = months.map((month, i) => {
      const available = rows.filter((p) => Number.isFinite(p.monthly?.[i]));
      const projects = available.filter((p) => p.monthly[i] > 0).length;
      const commits = available.reduce((n, p) => n + p.monthly[i], 0);
      return { month, projects, commits, measured: available.length };
    });
    const peak = Math.max(1, ...totals.map((m) => m[measure]));
    const covered = rows.filter(known).length;
    const eligible = rows.filter(full).length;
    const steady = rows.filter(runs[0][2]).length;
    const lead = el('rhythmLead');
    el('rhythmTitle').textContent =
      measure === 'commits' ? 'When did work peak?' : 'Which projects kept going?';
    if (measure === 'commits' && covered) {
      const sum = totals.reduce((n, m) => n + m.commits, 0);
      const busiest = totals.reduce((p, m) => (m.commits > p.commits ? m : p));
      lead.replaceChildren(
        node('strong', fmt(sum) + ' commits'),
        ' across ' +
          fmt(covered) +
          ' measured projects, ' +
          labelMonth(months[0]) +
          ' – ' +
          labelMonth(months.at(-1)) +
          '.',
        sum
          ? ' The busiest month was ' + labelMonth(busiest.month) + ' (' + fmt(busiest.commits) + ').'
          : '',
      );
    } else if (eligible) {
      lead.replaceChildren(
        node('strong', fmt(steady) + ' of ' + fmt(eligible)),
        ' projects with full coverage had a commit every month from ' +
          labelMonth(months[0]) +
          ' to ' +
          labelMonth(months.at(-1)) +
          '.',
      );
    } else {
      lead.textContent = 'No complete six-month histories in this selection.';
    }
    el('monthSource').textContent =
      'Default branches · Complete UTC months · ' +
      fmt(covered) +
      ' of ' +
      fmt(rows.length) +
      ' histories available';
    el('streakNote').textContent =
      'Choose a group to see its projects. Newer repositories count separately because they were created after the first month.';
    el('monthsPlot').replaceChildren();
    const read = (m) => {
      el('monthReading').textContent = m
        ? labelMonth(m.month) +
          ' · ' +
          fmt(m.commits) +
          ' commits across ' +
          fmt(m.projects) +
          ' projects with commits, out of ' +
          fmt(m.measured) +
          ' measured.'
        : 'Choose a month to filter to projects with commits. A dash means no measurement.';
    };
    const current = totals.find((m) => m.month === segment?.[0]);
    for (const m of totals) {
      const button = action(m.month, labelMonth(m.month), m.projects);
      const bar = node('span'),
        fill = node('i');
      if (m[measure] > 0) fill.style.height = (100 * m[measure]) / peak + '%';
      bar.append(fill);
      const value = m.measured ? fmt(m[measure]) : '—';
      button.setAttribute(
        'aria-label',
        labelMonth(m.month) + ' · ' + value + ' ' + measure + '. Filter to projects with commits.',
      );
      const number = node('b');
      const small = node('span', m.measured ? compact.format(m[measure]) : '—');
      small.className = 'compact-value';
      number.append(node('span', value), small);
      button.append(number, bar, node('span', labelMonth(m.month).split(' ')[0]));
      button.onpointerenter = button.onfocus = () => read(m);
      button.onpointerleave = button.onblur = () => read(current);
      el('monthsPlot').append(button);
    }
    read(current);
    for (const b of el('rhythm').querySelectorAll('[data-measure]')) {
      b.setAttribute('aria-pressed', String(measure === b.dataset.measure));
      b.onclick = () => {
        measure = b.dataset.measure;
        draw();
      };
    }
    drawGroups(el('streakList'), runs, rows);
  }

  function render(rows, hits) {
    const context = (parts) => (parts.includes(segment) ? rows : hits);
    if (months.length) renderMonths([...runs, ...windows].includes(segment) ? rows : hits);
    const section = el('storyBreakdown');
    section.replaceChildren();
    for (const topic of topics) {
      const article = node('article'),
        chart = node('div');
      chart.className = 'story-bars';
      const note = node('p', topic.note);
      note.className = 'note';
      const group = context(topic.parts);
      drawGroups(chart, topic.parts, group);
      article.append(node('h3', topic.title), note, chart);
      section.append(article);
    }
    for (const link of el('rhythm').querySelectorAll('.matchesLink'))
      link.textContent = 'Browse ' + projectCount(hits.length) + ' →';
  }

  function addHistory(host, p) {
    if (!months.length) return;
    host.append(node('h3', 'Monthly commits'));
    if (!known(p)) {
      host.append(node('p', 'No history for this project.'));
      return;
    }
    const series = node('div');
    series.className = 'mini-history';
    const peak = Math.max(1, ...p.monthly);
    months.forEach((m, i) => {
      const n = p.monthly[i];
      const col = node('div'),
        bar = node('i');
      bar.style.height = (80 * (n || 0)) / peak + 'px';
      col.append(node('b', n == null ? '—' : fmt(n)), bar, node('span', labelMonth(m)));
      series.append(col);
    });
    host.append(
      series,
      node(
        'p',
        'Default-branch commits per complete UTC month. A dash marks a month before the project was created.',
      ),
    );
  }
  return {
    render,
    restore,
    addHistory,
    clear: () => restore('', 'projects'),
    matches: (p) => !segment || segment[2](p),
    label: () => segment?.[1] || '',
    key: () => segment?.[0] || '',
    measure: () => measure,
  };
})();
