const express = require('express');
const { Prisma } = require('@prisma/client');

const prisma = require('../db');
const { findMatchingAppointment } = require('../services/appointmentMatcher');
const {
  assignNextPosition,
  computeEstimatedWait,
  recalculatePositions,
} = require('../services/queueService');
const checkinRateLimit = require('../middleware/checkinRateLimit');

const router = express.Router();

function serializeEntry(entry, estimatedWaitMin) {
  return {
    ticketId: entry.id,
    ticketNumber: entry.ticketNumber,
    position: entry.positionSnapshot,
    estimatedWaitMin,
    status: entry.status,
  };
}

// POST /checkins — AC1 (successful check-in), AC2 (no-match error), AC4
// (duplicate check-in returns the existing ticket instead of a new one).
router.post('/checkins', checkinRateLimit, async (req, res, next) => {
  try {
    const { queueId, patientName, dateOfBirth, confirmationCode } = req.body || {};

    if (!queueId || (!confirmationCode && (!patientName || !dateOfBirth))) {
      return res.status(400).json({
        error: 'Please provide a queue and either a confirmation code or your name and date of birth.',
      });
    }

    const appointment = await findMatchingAppointment(prisma, {
      queueId,
      patientName,
      dateOfBirth,
      confirmationCode,
    });

    if (!appointment) {
      // AC2: clear, non-technical error; caller keeps entered data client-side.
      return res.status(404).json({
        error: "We couldn't find a matching appointment for today. Please check your details and try again.",
      });
    }

    try {
      const entry = await prisma.$transaction((tx) =>
        assignNextPosition(tx, { queueId, appointmentId: appointment.id }),
      );
      const estimatedWaitMin = await computeEstimatedWait(prisma, queueId, entry.positionSnapshot);
      return res.status(201).json(serializeEntry(entry, estimatedWaitMin));
    } catch (err) {
      // AC4: the DB-level unique partial index (appointmentId WHERE
      // status='waiting') rejects a second concurrent/duplicate check-in.
      // Detect that specific violation and return the existing ticket
      // instead of a generic error.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        const existing = await prisma.queueEntry.findFirst({
          where: { appointmentId: appointment.id, status: 'waiting' },
        });
        if (existing) {
          const estimatedWaitMin = await computeEstimatedWait(
            prisma,
            queueId,
            existing.positionSnapshot,
          );
          return res.status(200).json(serializeEntry(existing, estimatedWaitMin));
        }
      }
      throw err;
    }
  } catch (err) {
    return next(err);
  }
});

// GET /checkins/:ticketId — AC3 poll target.
router.get('/checkins/:ticketId', async (req, res, next) => {
  try {
    const entry = await prisma.queueEntry.findUnique({ where: { id: req.params.ticketId } });

    if (!entry || entry.status === 'cancelled') {
      return res.status(404).json({ error: 'Ticket not found.' });
    }

    const estimatedWaitMin = await computeEstimatedWait(prisma, entry.queueId, entry.positionSnapshot);
    return res.status(200).json(serializeEntry(entry, estimatedWaitMin));
  } catch (err) {
    return next(err);
  }
});

// DELETE /checkins/:ticketId — AC5, patient leaves the queue.
router.delete('/checkins/:ticketId', async (req, res, next) => {
  try {
    const entry = await prisma.queueEntry.findUnique({ where: { id: req.params.ticketId } });

    if (!entry || entry.status !== 'waiting') {
      return res.status(404).json({ error: 'Ticket not found.' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.queueEntry.update({
        where: { id: entry.id },
        data: { status: 'cancelled', cancelledAt: new Date() },
      });
      await recalculatePositions(tx, entry.queueId);
    });

    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
