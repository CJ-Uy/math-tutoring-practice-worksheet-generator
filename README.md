# Practice Press

A focused SvelteKit app for creating polished, printable arithmetic worksheets for tutoring sessions.

## What it does

- Generates exactly 100 questions in a 10 × 10 window-card grid.
- Supports addition, subtraction, multiplication, and division.
- Includes five easy-to-understand difficulty levels.
- Offers one-click all-addition, all-subtraction, all-multiplication, all-division, or balanced 25/25/25/25 worksheets.
- Allows any custom operation ratio and normalizes it to 100 questions.
- Ramps division from 1-digit divisors with 1–2 digit dividends up to 2-digit divisors with 4-digit dividends.
- Keeps division exact by default, with a precise 0–100% remainder control.
- Can allow or prevent regrouping, zeros, negative subtraction answers, duplicate questions, and shuffled operation order.
- Creates a paired worksheet and answer key with the same short code.
- Saves the eight most recent worksheet seeds and settings in the browser so a code can be reopened.
- Previews both sheets on screen and downloads either one as an A4 landscape PDF.
- Includes a browser print layout matching the A4 preview.

## Run locally

```bash
npm install
npm run dev
```

Then open the local URL printed by Vite.

## Quality checks

```bash
npm run check
npm run build
```

## How worksheet codes work

Codes look like `WS-7H4K-M2QP`. They are derived from the worksheet’s random seed and generation settings, and are printed on both the worksheet and its answer key. Recent codes can be reopened on the same browser because the underlying seed and settings are stored locally.

The code is intended as a fast pairing and recent-history identifier. No student information is stored or transmitted.
