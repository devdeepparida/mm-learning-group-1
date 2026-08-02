// Rate limiting middleware for POST /checkins (Design Review, Step 3 — a
// tracked risk explicitly promoted to a required Step 4/5 task, not
// optional). Per-IP, conservative window/threshold suitable for a
// single-clinic v1; tune these constants once real concurrent-patient
// volume is known (see docs/architecture.md — Scalability is "Not Found").

const rateLimit = require('express-rate-limit');

// A single patient (or kiosk shared by several patients in a short window)
// should comfortably fit within this budget; it's generous enough to allow
// retries after a no-match error (AC2) without triggering false positives.
const WINDOW_MS = 60 * 1000; // 1 minute
const MAX_REQUESTS_PER_WINDOW = 10;

const checkinRateLimit = rateLimit({
  windowMs: WINDOW_MS,
  max: MAX_REQUESTS_PER_WINDOW,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many check-in attempts. Please wait a moment and try again.' },
});

module.exports = checkinRateLimit;
