// Tests for the pricing-2026-12-20 local build (Kali Love Stories estimator only). Run: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import handler from '../api/estimate.js';
import { countsForHours, imagesForEstimate, roundUpTo5, SECOND_SHOOTER } from '../lib/image-counts.js';

function call(body, { method = 'POST', origin = 'https://www.kalilovestories.com' } = {}) {
  return new Promise((resolve) => {
    const res = {
      code: 200,
      status(c) { this.code = c; return this; },
      setHeader() {},
      json(o) { resolve({ code: this.code, body: o }); return this; },
      end() { resolve({ code: this.code }); return this; },
    };
    handler({ method, headers: { origin }, body }, res);
  });
}

const base = (coverageHours, extraHours = 0, extra = {}) => ({
  coverageHours: String(coverageHours), extraHours: String(extraHours), guestCount: '40',
  secondShooter: false, album: 'No', locs: '0', engagement: 'No', rehearsal: 'No',
  secondDay: 'No', drone: 'No', timeline: 'One year (no surcharge)', ...extra,
});

const TABLE = [[3, 200, 50], [4, 260, 55], [5, 320, 60], [6, 380, 65], [7, 440, 70], [8, 500, 75]];

test('hourly table 3h-8h matches Kali\'s counts', () => {
  for (const [h, images, retouched] of TABLE) {
    const c = countsForHours(h);
    assert.equal(c.images, images, `${h}h images`);
    assert.equal(c.retouched, retouched, `${h}h retouched`);
    assert.equal(c.retouched % 5, 0);
  }
});

test('3h-8h table equals images = 20 + 60h, retouched = 35 + 5h', () => {
  for (let h = 3; h <= 8; h++) {
    assert.equal(countsForHours(h).images, 20 + 60 * h);
    assert.equal(countsForHours(h).retouched, 35 + 5 * h);
  }
});

test('base + additional hours map to total hours (3+1=4, 3+3=6, 3+4=7, 5+2=7, 5+3=8)', async () => {
  for (const [b, ex, total] of [[3, 1, 4], [3, 3, 6], [3, 4, 7], [5, 2, 7], [5, 3, 8], [8, 0, 8]]) {
    const r = await call(base(b, ex));
    assert.equal(r.code, 200);
    assert.equal(r.body.images.total_hours, total);
    const row = TABLE.find((x) => x[0] === total);
    assert.equal(r.body.images.images, row[1]);
    assert.equal(r.body.images.retouched, row[2]);
  }
});

test('past 8h: +60 images and +5 retouched per hour (DECIDED 1:20 AM ET)', () => {
  assert.deepEqual([countsForHours(9).images, countsForHours(9).retouched], [560, 80]);
  assert.deepEqual([countsForHours(10).images, countsForHours(10).retouched], [620, 85]);
  assert.deepEqual([countsForHours(12).images, countsForHours(12).retouched], [740, 95]);
  assert.equal(countsForHours(9).provisional, false);
});

test('below 3h returns null (estimator base starts at 3h)', () => {
  assert.equal(countsForHours(2), null);
  assert.equal(countsForHours('x'), null);
});

test('coverage below 3 is rejected with 400 and does not return a 3h price', async () => {
  for (const coverageHours of [undefined, 0, 1, 2, '0', '1', '2']) {
    const body = base(3);
    if (coverageHours === undefined) delete body.coverageHours;
    else body.coverageHours = coverageHours;
    const r = await call(body);
    assert.equal(r.code, 400, `coverageHours=${coverageHours}`);
    assert.equal(r.body.min, undefined);
    assert.equal(r.body.images, undefined);
    assert.match(r.body.error, /coverageHours/);
  }
});

test('checklist hour labels use hour/hours grammar', async () => {
  const r = await call(base(3));
  assert.equal(r.body.checklist.coverage, '3 hours + Extra: 0h');
  assert.equal(r.body.checklist.totalCoverage, '3 hours');
});

test('retouched counts round up to steps of 5', () => {
  assert.equal(roundUpTo5(52), 55);
  assert.equal(roundUpTo5(55), 55);
  assert.equal(roundUpTo5(56), 60);
});

test('second shooter keeps the same counts', async () => {
  for (const [b, ex] of [[3, 0], [5, 1], [8, 0], [8, 2]]) {
    const a = await call(base(b, ex));
    const s = await call(base(b, ex, { secondShooter: true }));
    assert.equal(s.body.images.images, a.body.images.images);
    assert.equal(s.body.images.retouched, a.body.images.retouched);
    assert.equal(s.body.images.second_shooter, true);
    assert.match(s.body.images.second_shooter_note, /same size/);
  }
  assert.equal(SECOND_SHOOTER.changesCounts, false);
});

test('display lines are plain numbers, never "minimum" or "at least"', async () => {
  for (let h = 3; h <= 12; h++) {
    const line = imagesForEstimate(h).display;
    assert.match(line, /^\d+ images, every one edited, \d+ in-depth retouched\.$/);
    assert.doesNotMatch(line, /minimum|at least/i);
  }
  const r = await call(base(3));
  assert.doesNotMatch(JSON.stringify(r.body), /minimum|at least/i);
});

test('KLS only: no Kali Artistry packages, stop-rule data in the response', async () => {
  for (const pkg of [undefined, 'trio', 'grand-tour', 'landmark']) {
    const r = await call(base(3, 0, pkg ? { package: pkg } : {}));
    assert.equal(r.body.packages, undefined);
    assert.equal(r.body.selectedPackage, undefined);
    assert.equal(r.body.stopRules, undefined);
    assert.doesNotMatch(JSON.stringify(r.body), /trio|grand tour|landmark|borough|travel time between/i);
    assert.equal(r.body.images.images, 200);
  }
});

test('prices unchanged: 3h, no add-ons, a year out is $1,378-$1,667', async () => {
  const r = await call(base(3));
  assert.equal(r.body.min, 1378);
  assert.equal(r.body.max, 1667);
  assert.equal(r.body.images.display, '200 images, every one edited, 50 in-depth retouched.');
  assert.ok(r.body.checklist.totalCoverage);
});

test('existing guards still work: GET 405, foreign origin 403', async () => {
  assert.equal((await call(base(3), { method: 'GET' })).code, 405);
  assert.equal((await call(base(3), { origin: 'https://example.com' })).code, 403);
});

test('fractional hours are rejected instead of floored separately', async () => {
  assert.equal(countsForHours(3.9), null);
  assert.equal(countsForHours(4.1), null);
  for (const [coverageHours, extraHours] of [[3.9, 0], [3, 1.9], [3.9, 1.9], ['3.5', '0'], ['3', '1.5']]) {
    const r = await call(base(coverageHours, extraHours));
    assert.equal(r.code, 400, `${coverageHours}+${extraHours}`);
    assert.match(r.body.error, /whole number/);
  }
  const whole = await call(base(3, 1));
  assert.equal(whole.code, 200);
  assert.equal(whole.body.images.total_hours, 4);
  assert.equal(whole.body.checklist.totalCoverage, '4 hours');
});

test('string booleans are parsed strictly and "false" does not add a second shooter', async () => {
  const asFalse = await call(base(3, 0, { secondShooter: 'false' }));
  assert.equal(asFalse.code, 200);
  assert.equal(asFalse.body.min, 1378);
  assert.equal(asFalse.body.max, 1667);
  assert.equal(asFalse.body.checklist.secondShooter, 'No');
  assert.equal(asFalse.body.images.second_shooter, false);

  const asTrue = await call(base(3, 0, { secondShooter: 'true' }));
  assert.equal(asTrue.code, 200);
  assert.equal(asTrue.body.min, 1853);
  assert.equal(asTrue.body.max, 2243);
  assert.equal(asTrue.body.checklist.secondShooter, 'Yes');

  const rejected = await call(base(3, 0, { secondShooter: 'yes' }));
  assert.equal(rejected.code, 400);
  assert.match(rejected.body.error, /secondShooter/);
});

test('updated Pixieset embed writes the count line with textContent and hides it when images is missing', () => {
  const html = readFileSync(new URL('../pixieset-frontend/estimator-embed.updated.html', import.meta.url), 'utf8');
  assert.match(html, /\$\('image-count'\)\.textContent=imgText/);
  assert.match(html, /\$\('image-count'\)\.hidden=!imgText/);
  assert.match(html, /if\(!im\|\|!Number\.isFinite\(im\.images\)\|\|!Number\.isFinite\(im\.retouched\)\)return ''/);
  assert.doesNotMatch(html, /innerHTML/);
});
