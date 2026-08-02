const express = require('express');

const prisma = require('../db');

const router = express.Router();

// GET /queues/:queueId/board — AC6: anonymized shared/kiosk display.
// Only ticketNumber + position are ever selected/serialized here — no
// patient-identifying fields are queried at all, so there's no risk of
// accidental leakage even if a client renders the raw response.
router.get('/queues/:queueId/board', async (req, res, next) => {
  try {
    const entries = await prisma.queueEntry.findMany({
      where: { queueId: req.params.queueId, status: 'waiting' },
      orderBy: { positionSnapshot: 'asc' },
      select: { ticketNumber: true, positionSnapshot: true },
    });

    const board = entries.map((e) => ({ ticketNumber: e.ticketNumber, position: e.positionSnapshot }));
    return res.status(200).json(board);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
