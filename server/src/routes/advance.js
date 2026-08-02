const express = require('express');

const prisma = require('../db');
const internalApiKey = require('../middleware/internalApiKey');
const { recalculatePositions, updateQueueStatsOnServed } = require('../services/queueService');

const router = express.Router();

// POST /queues/:queueId/advance — internal use only (no UI in this story).
// Marks the current front-of-queue `waiting` entry as `served` (default)
// or `no_show` (via { "status": "no_show" } in the body), triggering the
// rolling-average wait update and a transactional position recalculation
// for the rest of the queue (req #6/#8; Open Question #2).
router.post('/queues/:queueId/advance', internalApiKey, async (req, res, next) => {
  try {
    const { queueId } = req.params;
    const nextStatus = req.body && req.body.status === 'no_show' ? 'no_show' : 'served';

    const front = await prisma.queueEntry.findFirst({
      where: { queueId, status: 'waiting' },
      orderBy: { positionSnapshot: 'asc' },
    });

    if (!front) {
      return res.status(404).json({ error: 'No waiting patients in this queue.' });
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.queueEntry.update({
        where: { id: front.id },
        data: {
          status: nextStatus,
          servedAt: now,
        },
      });

      if (nextStatus === 'served') {
        const waitMinutes = (now.getTime() - new Date(front.checkedInAt).getTime()) / 60000;
        await updateQueueStatsOnServed(tx, queueId, waitMinutes);
      }

      await recalculatePositions(tx, queueId);
    });

    return res.status(200).json({ ticketId: front.id, ticketNumber: front.ticketNumber, status: nextStatus });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
