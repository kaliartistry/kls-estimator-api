// Image-count rules for the Kali Love Stories estimator (local build, branch pricing-2026-12-20).
// Kali Love Stories only: hours, number of images and number of retouched images.
// Kali's brand split (voice call, Dec 20 2026, ~1:13 AM ET): the Kali Artistry packages
// (City Hall, Landmark, The Trio, The Grand Tour), the travel-time rule, "inside the five boroughs"
// and the $225 add-on are Kali Artistry page copy only and are NOT part of this estimator.
// Source: Kali's decisions on Dec 20 2026, ops-board #138.
// Public wording uses plain numbers only, never "minimum" or "at least".

export const RULE_VERSION = '2026-12-20';

// Total coverage hours -> [images, retouched]. Equals images = 20 + 60h, retouched = 35 + 5h.
export const HOURLY_TABLE = Object.freeze({
  3: [200, 50],
  4: [260, 55],
  5: [320, 60],
  6: [380, 65],
  7: [440, 70],
  8: [500, 75],
});

// Hours past 8: +60 images and +5 retouched per hour. DECIDED (Kali delegated the pricing picks;
// locked by the parent agent, Dec 20 2026, 1:20 AM ET).
export const PAST_8H = Object.freeze({ imagesPerHour: 60, retouchedPerHour: 5, provisional: false });

// Retouched counts go in steps of 5, rounded up.
export const roundUpTo5 = (n) => Math.ceil(n / 5) * 5;

export const SECOND_SHOOTER = Object.freeze({
  changesCounts: false, // Kali, ~12:38 AM ET: same image and retouched counts
  note: 'Adding a second shooter keeps your gallery the same size. It adds coverage: two places at once, more angles and more perspectives.',
});


export function countsForHours(totalHours) {
  const h = Number(totalHours);
  // Whole hours only: do not floor a fractional total independently of pricing.
  if (!Number.isInteger(h) || h < 3) return null;
  if (h <= 8) {
    const [images, retouched] = HOURLY_TABLE[h];
    return { hours: h, images, retouched: roundUpTo5(retouched), beyondEight: false };
  }
  const extra = h - 8;
  const [baseImages, baseRetouched] = HOURLY_TABLE[8];
  return {
    hours: h,
    images: baseImages + extra * PAST_8H.imagesPerHour,
    retouched: roundUpTo5(baseRetouched + extra * PAST_8H.retouchedPerHour),
    beyondEight: true,
    provisional: false,
  };
}

export function displayLine(images, retouched) {
  return `${images} images, every one edited, ${retouched} in-depth retouched.`;
}

// Build the "images" block for an hourly estimate. Second shooter never changes counts.
export function imagesForEstimate(totalHours, secondShooter = false) {
  const c = countsForHours(totalHours);
  if (!c) return null;
  const out = {
    total_hours: c.hours,
    images: c.images,
    retouched: c.retouched,
    display: displayLine(c.images, c.retouched),
    second_shooter: !!secondShooter,
    provisional: !!c.provisional,
    rule_version: RULE_VERSION,
  };
  if (secondShooter) out.second_shooter_note = SECOND_SHOOTER.note;
  return out;
}
