// Keep the vendor guide separate from repository search, metrics and shortlists.
const commercial = (() => {
  const { products, groups, reviewed } = catalog.commercial;
  const labels = {
    'Session managers and workspaces': 'Workspaces',
    'Coding agents and development tools': 'Coding tools',
    'Cloud agents and team platforms': 'Cloud & teams',
  };
  const categories = ['', ...groups];
  const ordered = [...products].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const picks = new Set();
  const search = el('toolSearch');
  let group = '';
  let comparing = false;

  function parameters() {
    const params = new URLSearchParams();
    if (group) params.set('group', group);
    if (search.value) params.set('q', search.value);
    for (const tool of picks) params.append('tool', tool.name);
    if (comparing) params.set('sideBySide', '1');
    return params;
  }

  function restore(params) {
    group = groups.includes(params.get('group')) ? params.get('group') : '';
    search.value = params.get('q') || '';
    picks.clear();
    for (const name of params.getAll('tool')) {
      const tool = products.find((p) => p.name === name);
      if (tool && picks.size < 4) picks.add(tool);
    }
    comparing = picks.size >= 2 && params.get('sideBySide') === '1';
  }

  function vendorLink(tool, plan = false) {
    const link = node('a', plan ? tool.plan : tool.name);
    link.href = plan ? tool.pricing : tool.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.append(' ', icon('out'));
    if (plan && tool.notice) {
      const note = node('small', tool.notice);
      note.className = 'plan-note';
      link.append(note);
    }
    return link;
  }

  function badge(tool) {
    const text = node('span', labels[tool.group] || tool.group);
    text.className = 'workflow';
    text.dataset.group = categories.indexOf(tool.group);
    return text;
  }

  function renderRow(tool) {
    const row = node('tr');
    const check = node('input');
    check.type = 'checkbox';
    check.setAttribute('aria-label', 'Compare ' + tool.name);
    check.checked = picks.has(tool);
    check.disabled = !check.checked && picks.size >= 4;
    check.onchange = () => {
      const index = row.sectionRowIndex;
      if (check.checked) picks.add(tool);
      else picks.delete(tool);
      draw();
      el('toolRows').rows[index].querySelector('input').focus({ preventScroll: true });
    };
    row.insertCell().append(check);
    const name = node('th');
    name.scope = 'row';
    name.append(vendorLink(tool));
    row.append(name);
    row.insertCell().append(badge(tool));
    row.insertCell().textContent = tool.description;
    row.insertCell().append(vendorLink(tool, true));
    return row;
  }

  function renderComparison() {
    const container = el('toolComparison');
    container.replaceChildren();
    if (!comparing) return;
    for (const tool of picks) {
      const article = node('article');
      const title = node('h3');
      title.append(vendorLink(tool));
      const remove = node('button', 'Remove');
      remove.setAttribute('aria-label', 'Remove ' + tool.name);
      remove.onclick = () => {
        picks.delete(tool);
        if (picks.size < 2) comparing = false;
        draw();
        (container.querySelector('button') || el('toolSearch')).focus();
      };
      article.append(badge(tool), title, node('p', tool.description), vendorLink(tool, true), remove);
      container.append(article);
    }
  }

  el('guideDate').textContent = products.length + ' products · Reviewed ' + reviewed +
    (catalog.commercial.checked ? ' · Plan scan ' + catalog.commercial.checked : '');
  const filters = categories.map((label) => {
    const b = node('button');
    b.append(node('span', labels[label] || label || 'All tools'), node('b'));
    b.onclick = () => {
      group = label;
      comparing = false;
      draw();
    };
    el('toolGroups').append(b);
    return b;
  });
  function render() {
    const terms = search.value.trim().toLowerCase().split(/\s+/);
    const matches = ordered.filter((tool) => {
      const text = [tool.name, tool.description, tool.plan, tool.group, labels[tool.group]]
        .join(' ')
        .toLowerCase();
      return terms.every((term) => text.includes(term));
    });
    filters.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(group === categories[i]));
      b.lastChild.textContent = i
        ? matches.filter((p) => p.group === categories[i]).length
        : matches.length;
    });
    const hits = matches.filter((p) => !group || p.group === group);
    el('toolShareStatus').textContent = '';
    el('toolShareFallback').hidden = true;
    el('toolReset').hidden = comparing || (!group && !search.value);
    el('toolUnpick').hidden = comparing || !picks.size;
    el('toolActions').classList.toggle('has-picks', !comparing && picks.size > 0);
    const counter = hits.length + (hits.length === 1 ? ' tool' : ' tools');
    el('toolCount').textContent = comparing
      ? 'Comparing ' + picks.size + ' products'
      : counter + ' · ' + (picks.size ? picks.size + ' of 4 selected' : 'Select 2–4 to compare');
    el('toolCompare').textContent = comparing ? 'Back to list' : 'Compare (' + picks.size + ')';
    el('toolCompare').setAttribute('aria-expanded', String(comparing));
    el('toolCompare').disabled = picks.size < 2;
    el('toolPicks').hidden = !comparing;
    el('marketList').hidden = comparing;
    el('toolEmpty').hidden = !!hits.length;
    el('toolRows').replaceChildren(...hits.map(renderRow));
    renderComparison();
  }

  search.oninput = () => {
    comparing = false;
    draw();
  };
  el('toolReset').onclick = () => {
    search.value = '';
    group = '';
    comparing = false;
    draw();
    search.focus();
  };
  el('toolCompare').onclick = () => {
    comparing = !comparing;
    draw();
    el('toolGroups').scrollIntoView({ block: 'nearest' });
  };
  el('toolUnpick').onclick = el('toolClear').onclick = () => {
    picks.clear();
    comparing = false;
    draw();
    search.focus();
  };
  el('toolShare').onclick = copyView;
  return { render, restore, parameters };
})();
