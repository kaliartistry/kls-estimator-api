// Tests for the pricing-2026-12-20 local build (Kali Love Stories estimator only). Run: node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/estimate.js';
import { countsForHours, imagesForEstimate, roundUpTo5, SECOND_SHOOTER } from '../api/image-counts.js';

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
    assert.match(line, /^\d+ images, every one edited, \d+ hand-retouched\.$/);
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
  assert.equal(r.body.images.display, '200 images, every one edited, 50 hand-retouched.');
  assert.ok(r.body.checklist.totalCoverage);
});

test('existing guards still work: GET 405, foreign origin 403', async () => {
  assert.equal((await call(base(3), { method: 'GET' })).code, 405);
  assert.equal((await call(base(3), { origin: 'https://example.com' })).code, 403);
});
