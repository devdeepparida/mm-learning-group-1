// Internal API key middleware — protects the internal-only
// POST /queues/:queueId/advance endpoint (no UI in this story; intended
// for a future staff-facing feature or an ops/test script).
//
// IMPORTANT (Design Review, Step 3, Open Question #2): this is an interim
// measure until a real staff auth/session model exists. This route MUST
// also be deployed on a network path not reachable from the public
// patient-facing client (e.g. an internal-only route or reverse-proxy
// rule) — the header check alone is not a substitute for that network
// isolation, just defense-in-depth for this story's scope.

const crypto = require('crypto');

function timingSafeEqual(a, b) {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  // timingSafeEqual throws if lengths differ, so pad/compare lengths first
  // via a length check that itself doesn't leak more than "did it match" —
  // acceptable here since key length isn't meant to be secret.
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function internalApiKey(req, res, next) {
  const expected = process.env.INTERNAL_API_KEY;
  const provided = req.get('X-Internal-Api-Key');

  if (!expected) {
    // Misconfiguration: fail closed rather than silently allowing access.
    return res.status(500).json({ error: 'Server misconfiguration: INTERNAL_API_KEY not set' });
  }

  if (!provided || !timingSafeEqual(provided, expected)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  return next();
}

module.exports = internalApiKey;
