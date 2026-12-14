import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';


const output = process.env.ATLAS_SCREENSHOTS || join(tmpdir(), 'atlas-browser');
const site = new URL('../../catalog.html', import.meta.url);
const baseline = new URL('visual.json', import.meta.url);
const record = process.argv.includes('--record');
const references = record ? {} : JSON.parse(await readFile(baseline, 'utf8'));
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });

// Average native pixels in each RGB tile. Canvas downscaling uses different
// interpolation on different GPUs and can alias the printed halftone dots.
async function compareImage(locator, id) {
  const png = await locator.screenshot({ animations: 'disabled' });
  const pixels = await locator.evaluate(async (_, data) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + data;
    await image.decode();
    const canvas = document.createElement('canvas');
    const w = canvas.width = image.width;
    const h = canvas.height = image.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0);
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const sums = new Uint32Array(24 * 14 * 3);
    const counts = new Uint32Array(24 * 14);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tile = Math.floor(y * 14 / h) * 24 + Math.floor(x * 24 / w);
        counts[tile]++;
        for (let c = 0; c < 3; c++) sums[3 * tile + c] += rgba[4 * (y * w + x) + c];
      }
    }
    return Array.from(sums, (sum, i) => Math.round(sum / counts[Math.floor(i / 3)]));
  }, png.toString('base64'));
  if (record) {
    assert(!process.env.CI, 'Record baselines locally');
    references[id] = Buffer.from(pixels).toString('base64');
    return;
  }
  const expected = Buffer.from(references[id], 'base64');
  assert.equal(expected.length, pixels.length);
  const delta = pixels.reduce((sum, n, i) => sum + Math.abs(n - expected[i]), 0) / pixels.length;
  console.log(id, 'mean RGB difference', delta.toFixed(2));
  assert(delta < 12, id + ' visual difference ' + delta.toFixed(2));
}

async function check(width) {
  const touch = width < 600;
  const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: touch,
    isMobile: touch, reducedMotion: 'reduce' });
  const errors = [];
  page.setDefaultTimeout(5000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route(/^https?:/, route => route.abort());
  const q = selector => page.locator(selector);
  const press = locator => touch ? locator.tap() : locator.click();
  const click = selector => press(q(selector));
  const nav = hash => click('nav a[href="#' + hash + '"]');
  const count = async () => parseInt(await q('#count').textContent(), 10);
  const shot = name => page.screenshot({ path: join(output, name + '-' + width + '.png') });
  async function layout(name) {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].filter(i => i.offsetWidth).map(i => i.decode()));
      window.scrollTo(0, 0);
    });
    await shot(name);
    const overflow = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('nav, .mast, .controls, .cover-title, .market-head, .story-head')];
      return [document.documentElement, ...boxes].filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 2)
        .map(e => e.className || e.tagName);
    });
    assert.deepEqual(overflow, [], name + ' overflows at ' + width);
    assert.deepEqual(errors, []);
  }
  try {
    await page.goto(site.href);
    const catalog = JSON.parse(await q('#catalog').textContent());
    const total = catalog.projects.length;
    const cards = q('#covers a');
    assert.equal(await cards.count(), new Set(catalog.projects.map(p => p.category)).size);
    await layout('explore');
    const summary = q('#summaryRows a');
    assert.equal(await summary.count(), await cards.count());
    const active = catalog.projects.filter(p => p.status === 'Active').length;
    assert.equal(await q('#summaryActive').textContent(), active.toLocaleString('en-US') +
      ' of ' + total.toLocaleString('en-US') + ' active in 30 days');
    for (const [category, value] of await summary.evaluateAll(rows =>
      rows.map(row => [row.dataset.task, row.querySelector('b').textContent]))) {
      const group = catalog.projects.filter(p => p.category === category);
      assert.equal(value, group.filter(p => p.status === 'Active').length + '/' + group.length);
    }
    await q('.atlas-summary').screenshot({path: join(output, 'summary-' + width + '.png')});
    assert.equal(await cards.evaluateAll(els => els.filter(e => e.offsetTop === els[0].offsetTop).length),
      touch ? 1 : width <= 1080 ? 2 : 3);
    if (width === 1440 || width === 390) {
      await compareImage(q('.brand img'), 'logo-' + width);
      await compareImage(q('#covers [data-task="terminal"] .cover'), 'terminal-' + width);
    }
    await click('#covers [data-task="terminal"]');
    assert.equal(await count(), catalog.projects.filter(p => p.category === 'terminal').length);
    await layout('directory');
    await q('#search').fill('no-such-project-xyz-999');
    assert.equal(await count(), 0);
    await click('#reset');
    assert.equal(await count(), total);
    await q('#rows input').first().check();
    await q('#rows input').nth(1).check();
    await click('#compare');
    assert.equal(await q('#comparison tr').first().locator('a').count(), 2);
    await layout('comparison');
    await click('#clearSelection');
    await nav('projectMap');
    await layout('map');
    const paired = catalog.projects.filter(p => Number.isFinite(p.stars) && Number.isFinite(p.commits_90d));
    assert.equal(await q('#plot svg circle[opacity]').count(), paired.length);
    const group = q('#quadrants button:enabled').first();
    const size = Number((await group.locator('strong').textContent()).replaceAll(',', ''));
    await press(group);
    assert.equal(await count(), size);
    await click('#clearMap');
    await nav('insights');
    await layout('insights');
    assert.equal(await q('#monthsPlot button').count(), 6);
    await click('[data-measure="commits"]');
    assert.equal(await q('[data-measure="commits"]').getAttribute('aria-pressed'), 'true');
    await q('#band button').first().focus();
    await page.keyboard.press('Enter');
    assert(await q('#inspectDialog').isVisible());
    await page.keyboard.press('Escape');
    await nav('changes');
    await layout('changes');
    await nav('commercial');
    await layout('commercial');
    assert.equal(await q('#toolRows tr').count(), catalog.commercial.products.length);
    await q('#toolRows input').first().check();
    await q('#toolRows input').nth(1).check();
    await click('#toolCompare');
    assert.equal(await q('#toolComparison article').count(), 2);
    await layout('tool-comparison');
    console.log('Passed catalog flows at ' + width + 'px');
  } catch (e) {
    await shot('failure').catch(() => {});
    throw e;
  } finally { await page.close(); }
}
try {
  for (const width of [1440, 768, 390, 320]) await check(width);
  if (record) await writeFile(baseline, JSON.stringify(references, null, 2) + '\n');
} finally { await browser.close(); }
