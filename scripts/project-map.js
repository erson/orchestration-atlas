const projectMap = (() => {
  const metrics = {
    commits_90d: 'Commits (90 days)',
    contributors: 'Contributors',
    forks: 'Forks',
    releases_12m: 'Releases (12 months)',
  };
  const questions = {
    commits_90d: 'Do more stars mean more commits?',
    contributors: 'Do popular tools have larger teams?',
    forks: 'Which projects get forked?',
    releases_12m: 'Who ships more often?',
  };
  const terms = {
    commits_90d: 'commit count',
    contributors: 'contributor count',
    forks: 'fork count',
    releases_12m: 'release count',
  };
  let cursor = -1,
    tip;
  const special = ['zero-stars', 'missing-stars', 'zero-y', 'missing-y'];
  const boundsNames = ['Minimum stars', 'Maximum stars', 'Minimum activity', 'Maximum activity'];
  let metric = 'commits_90d',
    selection = '',
    bounds = [],
    cohort = [];
  let svg, selector, fields, buckets, notes, pointInfo, resetButton, brush, geometry, plotted;
  let drag = null;

  const number = (value) => value.toLocaleString('en-US');

  const unknown = (value) => !Number.isFinite(value) || value < 0;
  function matches(p) {
    const x = p.stars,
      y = p[metric];
    switch (selection) {
      case 'zero-stars':
        return x === 0;
      case 'missing-stars':
        return unknown(x);
      case 'zero-y':
        return y === 0;
      case 'missing-y':
        return unknown(y);
      case 'range':
        return (
          !unknown(x) &&
          !unknown(y) &&
          x >= bounds[0] &&
          x <= bounds[1] &&
          y >= bounds[2] &&
          y <= bounds[3]
        );
      default:
        return true;
    }
  }
  function clear() {
    metric = 'commits_90d';
    selection = '';
    bounds = [];
  }
  function exportState() {
    if (metric === 'commits_90d' && !selection) return '';
    return [metric, selection, ...bounds].join(':');
  }
  function restoreState(value) {
    clear();
    if (typeof value !== 'string' || !value) return;
    const [key, type = '', ...values] = value.split(':');
    if (!Object.hasOwn(metrics, key)) return;
    const nums = values.map(Number);
    if (type === 'range') {
      if (
        nums.length !== 4 ||
        !nums.every((n) => Number.isSafeInteger(n) && n >= 0) ||
        nums[1] < nums[0] ||
        nums[3] < nums[2]
      )
        return;
    } else if ((type && !special.includes(type)) || nums.length) return;
    metric = key;
    selection = type;
    bounds = nums;
  }
  function change(type = '', values = []) {
    selection = type;
    bounds = values;
    api.onChange();
  }
  function shape(tag, attributes, content) {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, val] of Object.entries(attributes)) n.setAttribute(key, val);
    if (content != null) n.textContent = content;
    return n;
  }
  function button(text, fn) {
    const b = node('button', text);
    b.type = 'button';
    b.onclick = fn;
    return b;
  }
  function mount() {
    const root = el('projectMap');
    root.innerHTML = `
      <div class="story-head">
        <div><h2 id="mapQuestion"></h2><p id="mapLead"></p></div>
        <label>Compare stars with <select id="axis" aria-label="Vertical axis"></select></label>
      </div>
      <div class="map-grid">
        <div class="map-left">
          <div id="plot"></div>
          <p class="note" id="mapHelp">Tap a dot for project details. Drag to filter a region, or use the arrow keys and Enter.</p>
          <p id="pointInfo" role="status"></p>
        </div>
        <aside id="mapLegend">
          <h3>Read the map</h3>
          <p class="note" id="mapMedian"></p>
          <div id="quadrants"></div>
          <div id="mapBuckets"></div>
        </aside>
      </div>
      <div class="map-foot"><p id="mapSummary" aria-live="polite"></p>
        <button id="clearMap">Clear map filter</button>
        <a href="#insights" class="matchesLink">See this group in Insights →</a></div>
      <details id="mapRange"><summary>Enter a range</summary></details>
      <p class="note">Both axes use log₁₀(1 + count) to keep zeros visible. Dots can overlap. Median lines follow the plotted projects before the map selection. Ties belong to the higher group.</p>
    `;
    selector = el('axis');
    for (const [key, label] of Object.entries(metrics)) selector.add(new Option(label, key));
    selector.onchange = () => {
      metric = selector.value;
      change();
    };
    svg = shape('svg', {
      role: 'group',
      tabindex: 0,
      'aria-label': 'Project scatter plot',
      'aria-describedby': 'mapHelp',
    });
    svg.onpointerdown = startDrag;
    svg.onpointermove = move;
    svg.onpointerup = endDrag;
    svg.onpointercancel = cancelDrag;
    svg.onlostpointercapture = cancelDrag;
    svg.onpointerleave = () => {
      if (!drag) highlight(-1);
    };
    svg.onkeydown = (event) => {
      if (!plotted.length) return;
      let i = cursor;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') i = i <= 0 ? plotted.length - 1 : i - 1;
      else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') i = (i + 1) % plotted.length;
      else if (event.key === 'Home') i = 0;
      else if (event.key === 'End') i = plotted.length - 1;
      else if (event.key === 'Enter' && i >= 0) inspectProject(plotted[i].p);
      else if (event.key === 'Escape') i = -1;
      else return;
      event.preventDefault();
      highlight(i);
    };
    svg.onfocus = () => {
      if (cursor < 0 && plotted.length) highlight(0);
    };
    svg.onblur = () => {
      if (!drag) highlight(-1);
    };
    el('plot').append(svg);
    tip = node('div');
    tip.className = 'plot-tip';
    tip.hidden = true;
    el('plot').append(tip);
    pointInfo = el('pointInfo');
    buckets = el('mapBuckets');
    for (const key of special) buckets.append(button('', () => change(selection === key ? '' : key)));
    notes = el('mapSummary');
    resetButton = el('clearMap');
    resetButton.onclick = () => change();
    const details = el('mapRange'),
      form = node('form');
    form.className = 'filters';
    fields = boundsNames.map((text) => {
      const label = node('label'),
        caption = node('span', text),
        input = node('input');
      input.type = 'number';
      input.step = '1';
      input.min = '0';
      label.append(caption, input);
      form.append(label);
      return input;
    });
    const apply = node('button', 'Apply range');
    apply.type = 'submit';
    form.append(apply);
    form.onsubmit = (event) => {
      event.preventDefault();
      const defaults = [0, geometry.maxX, 0, geometry.maxY];
      const nums = fields.map((input, i) => (input.value === '' ? defaults[i] : input.valueAsNumber));
      for (let i = 0; i < nums.length; i++) {
        if (!Number.isSafeInteger(nums[i]) || nums[i] < 0 || (i % 2 && nums[i] < nums[i - 1])) {
          fields[i].setCustomValidity(
            'Enter a non-negative whole number. Each maximum must be at least its minimum.',
          );
          fields[i].reportValidity();
          fields[i].setCustomValidity('');
          return;
        }
      }
      change('range', nums);
    };
    details.append(form);
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(() => {
        if (!el('projectMap').hidden && geometry && geometry.width !== getWidth()) render(cohort);
      }).observe(svg);
    }
  }
  function getWidth() {
    return Math.max(240, Math.round(svg.getBoundingClientRect().width) || 640);
  }
  function position(event) {
    const box = svg.getBoundingClientRect();
    return [
      Math.max(
        geometry.left,
        Math.min(geometry.right, ((event.clientX - box.left) * geometry.width) / box.width),
      ),
      Math.max(
        geometry.top,
        Math.min(geometry.bottom, ((event.clientY - box.top) * geometry.height) / box.height),
      ),
    ];
  }
  function nearest(pos) {
    let best,
      distance = 13;
    for (const dot of plotted) {
      const d = Math.hypot(dot.x - pos[0], dot.y - pos[1]);
      if (d <= distance) {
        distance = d;
        best = dot;
      }
    }
    return best;
  }
  function setBrush(x1, y1, x2, y2) {
    Object.entries({
      x: Math.min(x1, x2),
      y: Math.min(y1, y2),
      width: Math.abs(x1 - x2),
      height: Math.abs(y1 - y2),
    }).forEach(([name, value]) => brush.setAttribute(name, value));
    brush.setAttribute('visibility', 'visible');
  }
  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const box = svg.getBoundingClientRect(),
      x = ((event.clientX - box.left) * geometry.width) / box.width;
    const y = ((event.clientY - box.top) * geometry.height) / box.height;
    if (
      x < geometry.left - 4 ||
      x > geometry.right + 4 ||
      y < geometry.top - 4 ||
      y > geometry.bottom + 4
    )
      return;
    highlight(-1);
    drag = { start: position(event), id: event.pointerId };
    svg.setPointerCapture(event.pointerId);
  }
  function move(event) {
    const pos = position(event);
    if (drag) {
      if (event.pointerId === drag.id) {
        setBrush(...drag.start, ...pos);
        const count = plotted.filter(
          ({ x, y }) =>
            x >= Math.min(pos[0], drag.start[0]) &&
            x <= Math.max(pos[0], drag.start[0]) &&
            y >= Math.min(pos[1], drag.start[1]) &&
            y <= Math.max(pos[1], drag.start[1]),
        ).length;
        pointInfo.textContent = projectCount(count) + ' inside the selection';
      }
    } else {
      const dot = nearest(pos);
      highlight(dot ? plotted.indexOf(dot) : -1);
    }
  }
  function cancelDrag() {
    if (!drag) return;
    drag = null;
    render(cohort);
  }
  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const pos = position(event),
      start = drag.start,
      g = geometry;
    drag = null;
    if (Math.hypot(pos[0] - start[0], pos[1] - start[1]) < 5) {
      const dot = nearest(pos);
      if (dot) {
        highlight(plotted.indexOf(dot));
        inspectProject(dot.p);
      } else render(cohort);
      return;
    }
    const xAt = (x) => 10 ** (((x - g.left) / (g.right - g.left)) * g.xPower) - 1;
    const yAt = (y) => 10 ** (((g.bottom - y) / (g.bottom - g.top)) * g.yPower) - 1;
    // Include precisely the integer coordinates enclosed by the brush.
    const lower = (n) => Math.max(0, Math.ceil(n - 1e-7));
    const upper = (n) => Math.floor(n + 1e-7);
    const values = [
      lower(xAt(Math.min(pos[0], start[0]))),
      upper(xAt(Math.max(pos[0], start[0]))),
      lower(yAt(Math.max(pos[1], start[1]))),
      upper(yAt(Math.min(pos[1], start[1]))),
    ];
    if (values[0] > values[1] || values[2] > values[3]) {
      render(cohort);
      pointInfo.textContent = 'No whole counts in this range. Try a larger area.';
      return;
    }
    change('range', values);
  }
  function tick(value) {
    if (value >= 1000000) return number(value / 1000000) + 'm';
    if (value >= 1000) return number(value / 1000) + 'k';
    return number(value);
  }

  function highlight(index) {
    cursor = index;
    const dot = plotted[index];
    const marker = el('dotMarker');
    marker.setAttribute('visibility', dot ? 'visible' : 'hidden');
    tip.hidden = !dot;
    if (!dot) {
      pointInfo.textContent = '';
      return;
    }
    const { p, x, y } = dot;
    marker.setAttribute('cx', x);
    marker.setAttribute('cy', y);
    const stats = number(p.stars) + ' stars · ' + number(p[metric]) + ' ' + metrics[metric].toLowerCase();
    tip.replaceChildren(node('b', p.name), node('span', stats));
    tip.style.left = clamp(x - tip.offsetWidth / 2, 0, geometry.width - tip.offsetWidth) + 'px';
    tip.style.top = (y > tip.offsetHeight + 10 ? y - tip.offsetHeight - 10 : y + 13) + 'px';
    pointInfo.textContent = p.repo + ' · ' + stats;
  }
  function clamp(x, lo, hi) {
    return Math.max(lo, Math.min(hi, x));
  }
  function filterLabel() {
    if (!selection) return '';
    const name = metrics[metric].toLowerCase();
    if (selection === 'range')
      return (
        number(bounds[0]) +
        '–' +
        number(bounds[1]) +
        ' stars · ' +
        number(bounds[2]) +
        '–' +
        number(bounds[3]) +
        ' ' +
        name
      );
    return {
      'zero-stars': 'Zero stars',
      'zero-y': 'Zero ' + name,
      'missing-stars': 'Unknown stars',
      'missing-y': 'Unknown ' + name,
    }[selection];
  }
  function median(rows, key) {
    const values = rows.map((p) => p[key]).sort((a, b) => a - b);
    const mid = Math.floor(values.length / 2);
    return values.length % 2 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
  }
  function render(rows) {
    cohort = rows;
    if (!svg) mount();
    drag = null;
    selector.value = metric;
    const valid = rows.filter((p) => !unknown(p.stars) && !unknown(p[metric]));
    const width = getWidth(),
      small = width < 540,
      height = small ? 342 : 406;
    const left = small ? 45 : 61,
      right = width - 21,
      top = 34,
      bottom = height - 52;
    const extent = (key) => Math.max(1, ...valid.map((p) => p[key]));
    const maxX = extent('stars'),
      maxY = extent(metric);
    const xPower = Math.log10(1 + maxX) * 1.04,
      yPower = Math.log10(1 + maxY) * 1.08;
    geometry = { width, left, right, top, bottom, height, xPower, yPower, maxX, maxY };
    const xPos = (value) => left + (Math.log10(1 + value) / xPower) * (right - left);
    const yPos = (value) => bottom - (Math.log10(1 + value) / yPower) * (bottom - top);
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('height', height);
    svg.replaceChildren();
    function line(x1, y1, x2, y2, css) {
      svg.append(shape('line', { x1, y1, x2, y2, class: css || 'grid-rule' }));
    }
    function label(x, y, text, attributes = {}) {
      svg.append(shape('text', { x, y, 'text-anchor': 'middle', ...attributes }, text));
    }
    const medX = valid.length ? median(valid, 'stars') : 0;
    const medY = valid.length ? median(valid, metric) : 0;
    const splitX = Math.ceil(medX),
      splitY = Math.ceil(medY);
    const xCut = xPos(medX),
      yCut = yPos(medY);
    const name = metrics[metric].toLowerCase();
    const quadrants = [
      ['Fewer stars, higher ' + terms[metric], '#ff7448', 0, 1],
      ['More stars, higher ' + terms[metric], '#aedb28', 1, 1],
      ['Fewer stars, lower ' + terms[metric], '#aca1ff', 0, 0],
      ['More stars, lower ' + terms[metric], '#4edcd1', 1, 0],
    ];
    const cuts = [
      [left, xCut, right],
      [bottom, yCut, top],
    ];
    const groups = quadrants.map(([label, color, x, y], i) => {
      const [xs, ys] = cuts;
      const values = [x ? splitX : 0, x ? maxX : splitX - 1, y ? splitY : 0, y ? maxY : splitY - 1];
      const count = valid.filter(
        (p) =>
          p.stars >= values[0] &&
          p.stars <= values[1] &&
          p[metric] >= values[2] &&
          p[metric] <= values[3],
      ).length;
      svg.append(
        shape('rect', {
          x: xs[x],
          y: ys[y + 1],
          width: xs[x + 1] - xs[x],
          height: ys[y] - ys[y + 1],
          fill: color,
          opacity: 0.095,
        }),
      );
      return { label, color, values, count, letter: 'ABCD'[i] };
    });
    const typical = number(medX) + ' stars and ' + number(medY) + ' ' + name;
    el('mapQuestion').textContent = questions[metric];
    el('mapMedian').textContent = valid.length
      ? 'Median of ' + number(valid.length) + ' projects: ' + typical + '. Select a group.'
      : 'No numeric pairs for this selection.';
    const leaders = el('mapLead');
    if (!valid.length)
      leaders.textContent = 'No matching projects have both measurements. Clear a filter to see more.';
    else if (selection) {
      const selected = rows.filter(matches);
      const paired = valid.filter(matches);
      leaders.replaceChildren(
        node('strong', projectCount(selected.length)),
        ' selected.' +
          (paired.length
            ? ' Median: ' +
              number(median(paired, 'stars')) +
              ' stars and ' +
              number(median(paired, metric)) +
              ' ' +
              name +
              '.'
            : ''),
      );
    } else {
      const below = valid.filter((p) => p.stars < medX);
      const above = valid.filter((p) => p.stars >= medX);
      if (below.length) {
        leaders.replaceChildren(
          'Below ' + number(medX) + ' stars, the median was ',
          node('strong', number(median(below, metric)) + ' ' + name),
          '. At or above that mark, it was ',
          node('strong', number(median(above, metric))),
          '.',
        );
      } else {
        leaders.textContent =
          'All measured projects in this selection have at least ' + number(medX) + ' stars.';
      }
    }
    const options = el('quadrants');
    options.replaceChildren();
    for (const { label, color, values, count, letter } of groups) {
      const active = selection === 'range' && bounds.every((v, i) => v === values[i]);
      const b = button('', () => {
        if (active) change();
        else change('range', values);
        options.children['ABCD'.indexOf(letter)]?.focus({ preventScroll: true });
      });
      b.setAttribute('aria-pressed', String(active));
      b.disabled = !count && !active;
      b.onpointerenter = b.onfocus = () => {
        for (const point of plotted)
          point.mark.classList.toggle('group-dim', groups[point.group].letter !== letter);
      };
      b.onpointerleave = b.onblur = () => {
        for (const point of plotted) point.mark.classList.remove('group-dim');
      };
      const key = node('i', letter);
      key.style.background = color;
      b.append(key, node('span', label), node('strong', number(count)));
      options.append(b);
    }
    const ticks = (power, limit, project, spread) => {
      const values = [0];
      for (let i = 0; i <= Math.floor(power); i++) {
        const n = 10 ** i;
        if (n <= limit && Math.abs(project(n) - project(values.at(-1))) >= spread) values.push(n);
      }
      return values;
    };
    for (const n of ticks(xPower, maxX, xPos, 32)) {
      const x = xPos(n);
      line(x, top, x, bottom);
      label(x, bottom + 19, tick(n));
    }
    for (const n of ticks(yPower, maxY, yPos, 19)) {
      const y = yPos(n);
      line(left, y, right, y);
      label(left - 7, y + 4, tick(n), { 'text-anchor': 'end' });
    }
    label((left + right) / 2, height - 6, 'GitHub stars →', { class: 'axis-title' });
    label(left, 19, metrics[metric] + ' ↑', { 'text-anchor': 'start', class: 'axis-title' });
    if (valid.length) {
      line(xCut, top, xCut, bottom, 'median-line');
      line(left, yCut, right, yCut, 'median-line');
    }
    plotted = [...valid]
      .sort((a, b) => a.stars - b.stars || a[metric] - b[metric] || a.repo.localeCompare(b.repo))
      .map((p) => ({
        p,
        x: xPos(p.stars),
        y: yPos(p[metric]),
        group: (p.stars >= medX ? 1 : 0) + (p[metric] < medY ? 2 : 0),
      }));
    for (const selected of [false, true])
      for (const point of plotted) {
        const { p, x, y, group } = point;
        if (matches(p) !== selected) continue;
        point.mark = shape('circle', {
          cx: x,
          cy: y,
          r: small ? 3.25 : 4.7,
          fill: groups[group].color,
          stroke: '#11271c',
          'stroke-width': 0.78,
          opacity: selected ? 0.84 : 0.115,
        });
        svg.append(point.mark);
      }
    for (const [i, g] of groups.entries()) {
      const isRight = i % 2,
        under = i > 1;
      const x = isRight ? right - 15 : left + 15,
        y = under ? bottom - 16 : top + 16;
      if (
        (isRight ? right - xCut : xCut - left) < 48 ||
        (under ? bottom - yCut : yCut - top) < 48 ||
        !g.count
      )
        continue;
      svg.append(shape('circle', { cx: x, cy: y, r: 11, fill: g.color, stroke: '#11271c' }));
      label(x, y + 4, g.letter, { class: 'axis-title' });
    }
    svg.append(
      shape('circle', {
        id: 'dotMarker',
        r: 8,
        fill: 'none',
        stroke: '#111',
        'stroke-width': 2,
        visibility: 'hidden',
      }),
    );
    highlight(-1);
    brush = shape('rect', {
      fill: '#159357',
      'fill-opacity': 0.08,
      stroke: '#14392e',
      'stroke-width': 1.8,
      visibility: 'hidden',
    });
    svg.append(brush);
    if (selection === 'range' && bounds[0] <= maxX && bounds[2] <= maxY)
      setBrush(
        xPos(bounds[0]),
        yPos(bounds[2]),
        xPos(Math.min(bounds[1], maxX)),
        yPos(Math.min(bounds[3], maxY)),
      );
    const labels = ['Zero stars', 'Unknown stars', 'Zero ' + name, 'Unknown ' + name];
    const counts = [
      rows.filter((p) => p.stars === 0).length,
      rows.filter((p) => unknown(p.stars)).length,
      rows.filter((p) => p[metric] === 0).length,
      rows.filter((p) => unknown(p[metric])).length,
    ];
    [...buckets.children].forEach((b, i) => {
      b.textContent = labels[i] + ' (' + number(counts[i]) + ')';
      b.setAttribute('aria-pressed', String(selection === special[i]));
      b.hidden =
        (!counts[i] && selection !== special[i]) ||
        (i === 3 &&
          selection !== special[i] &&
          rows.every((p) => unknown(p.stars) === unknown(p[metric])));
    });
    fields.forEach((input, i) => {
      input.value = selection === 'range' ? String(bounds[i]) : '';
      input.placeholder = String([0, maxX, 0, maxY][i]);
      if (i >= 2) input.previousElementSibling.textContent = (i === 2 ? 'Minimum ' : 'Maximum ') + name;
    });
    resetButton.disabled = !selection;
    const capped = metric === 'releases_12m' ? valid.filter((p) => p.releases_12m_capped).length : 0;
    notes.textContent =
      number(valid.length) +
      ' of ' +
      number(rows.length) +
      ' plotted · ' +
      number(rows.length - valid.length) +
      ' missing data' +
      (capped ? ' · ' + capped + ' release counts are lower bounds' : '');
  }
  const api = {
    render,
    matches,
    clear,
    exportState,
    restoreState,
    filterLabel,
    resetSelection() {
      selection = '';
      bounds = [];
    },
    onChange: () => {},
  };
  return api;
})();
