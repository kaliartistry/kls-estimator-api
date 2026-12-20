# pricing-2026-12-20 build notes (draft, local + draft PR only)

Kali Love Stories estimator only. Kali's brand split (voice call, Dec 20 2026, ~1:13 AM ET): the Kali Artistry packages (City Hall, Landmark, The Trio, The Grand Tour), the travel-time rule, "inside the five boroughs" and the $225 add-on are Kali Artistry (Zenfolio) page copy, prepared separately, and are not in this estimator.

Nothing merged, deployed or published. Merging to main may auto-deploy on Vercel and needs Kali's own typed go.

## Backend (api/)
- `lib/image-counts.js` (new; kept out of `api/` so Vercel does not publish it as its own function): hourly table 3h 200/50, 4h 260/55, 5h 320/60, 6h 380/65, 7h 440/70, 8h 500/75 (equals 20+60h images and 35+5h retouched); past 8h +60 images and +5 retouched per hour (DECIDED, 1:20 AM ET); retouched rounded up to steps of 5; second shooter keeps the same counts. No retouch add-on hook is built: the add-on is a future KLS estimator option (Kali, 1:16 AM ET), and its price is unset.
- `api/estimate.js`: adds `images` (from total hours = base + additional), and `ruleVersion`. Prices unchanged: 3h, no add-ons, a year out still returns $1,378-$1,667. Coverage below 3, fractional hours, and non-boolean `secondShooter` values other than `"true"`/`"false"` return 400.

## Front end
- `pixieset-frontend/`: live and updated Pixieset custom-code block. The update shows the count line under the price and adds an Images row to the selections list (which is also the print copy) and the copy/email summary. If the API response has no counts, nothing extra shows.

## Tests
- `node --test`: all tests pass, including coverage below 3, fractional hours, and string booleans.
- Browser test of the front end (headless Chrome, API answered from this branch): 65/65 pass, covering 3, 4, 6, 7, 8 and 10 hours, second shooter, fallback with the old backend, the old front end with the new backend, and no Kali Artistry package content.

## Decided since the first draft
- Counts past 8 hours (+60 / +5 per hour): DECIDED 1:20 AM ET.

## Still open
- Future KLS retouch add-on (decided as KLS, 1:16 AM ET): price and extra retouched count. Not built.
