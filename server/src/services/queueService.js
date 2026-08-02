// Queue Service — core business logic for the Patient Check-in Queue
// (CRA-189). Plain, unit-testable module: every function takes a Prisma
// client (or transaction client) as its first argument so it has no direct
// dependency on Express and can be unit-tested with a mocked client.
//
// See docs/architecture.md > Data Flow / Key Technology Decisions for the
// design this implements (cached positionSnapshot, transactional
// recalculation with row locking, rolling-average estimated wait).

/**
 * Assigns the next ticket number and position for a new waiting QueueEntry,
 * and creates it. Must be called inside a transaction by the caller (the
 * checkins route, T8) so the create + duplicate-detection (via the DB
 * unique partial index) happens atomically.
 */
async function assignNextPosition(prismaClient, { queueId, appointmentId }) {
  const last = await prismaClient.queueEntry.findFirst({
    where: { queueId },
    orderBy: { ticketNumber: 'desc' },
  });
  const ticketNumber = (last?.ticketNumber ?? 0) + 1;

  const waitingCount = await prismaClient.queueEntry.count({
    where: { queueId, status: 'waiting' },
  });
  const position = waitingCount + 1;

  const entry = await prismaClient.queueEntry.create({
    data: {
      queueId,
      appointmentId,
      ticketNumber,
      status: 'waiting',
      positionSnapshot: position,
    },
  });

  return entry;
}

/**
 * Computes a QueueEntry's 1-indexed position within its queue by counting
 * `waiting` entries with an earlier checkedInAt. Exposed standalone for
 * testability; the hot GET path uses the cached positionSnapshot instead
 * (see docs/architecture.md — "Cached positionSnapshot... rather than
 * computing position on every poll from scratch").
 */
async function computePosition(prismaClient, queueId, checkedInAt) {
  const aheadCount = await prismaClient.queueEntry.count({
    where: {
      queueId,
      status: 'waiting',
      checkedInAt: { lt: checkedInAt },
    },
  });
  return aheadCount + 1;
}

/**
 * Reads the queue's cached rolling-average wait and converts a position
 * into an estimated wait in minutes: the average time-per-patient times the
 * number of patients still ahead (position - 1).
 */
async function computeEstimatedWait(prismaClient, queueId, position) {
  const stats = await prismaClient.queueStats.findUnique({ where: { queueId } });
  const avgWaitMinutes = stats?.avgWaitMinutes ?? 0;
  const patientsAhead = Math.max(position - 1, 0);
  return Math.round(avgWaitMinutes * patientsAhead * 100) / 100;
}

/**
 * Recalculates positionSnapshot for every remaining `waiting` QueueEntry in
 * a queue, ordered by checkedInAt. Wrapped in a transaction with a row lock
 * (SELECT ... FOR UPDATE) scoped to that queueId's waiting rows so a
 * concurrent advance and cancel on the same queue cannot interleave and
 * produce an incorrect positionSnapshot (Design Review, Step 3).
 *
 * `prismaClient` may be the top-level Prisma Client (a new transaction is
 * opened) or an existing transaction client already inside one (the lock +
 * recalculation are appended to that same transaction) — callers that
 * already changed a status (advance/cancel) should pass their transaction
 * client so everything commits atomically together.
 */
async function recalculatePositions(prismaClient, queueId) {
  const run = async (tx) => {
    // Row-lock the queue's waiting entries for the duration of this
    // transaction so no concurrent recalculation can interleave.
    await tx.$queryRawUnsafe(
      'SELECT id FROM "QueueEntry" WHERE "queueId" = $1 AND status = \'waiting\' FOR UPDATE',
      queueId,
    );

    const waitingEntries = await tx.queueEntry.findMany({
      where: { queueId, status: 'waiting' },
      orderBy: { checkedInAt: 'asc' },
    });

    await Promise.all(
      waitingEntries.map((entry, index) =>
        tx.queueEntry.update({
          where: { id: entry.id },
          data: { positionSnapshot: index + 1 },
        }),
      ),
    );

    return waitingEntries.length;
  };

  // Prisma's interactive-transaction client (the object passed into a
  // `$transaction(async (tx) => ...)` callback) does not itself expose
  // `$transaction` — only the top-level PrismaClient does. So if we were
  // handed a `tx` that's already inside a transaction, run inline and let
  // the caller's transaction commit everything together; otherwise open a
  // new transaction here.
  if (typeof prismaClient.$transaction === 'function') {
    return prismaClient.$transaction(run);
  }
  return run(prismaClient);
}

/**
 * Updates a queue's rolling-average wait time after a QueueEntry is marked
 * `served`, using the plain incremental-average formula (simple rolling
 * average — requirements explicitly rule out ML-based prediction).
 */
async function updateQueueStatsOnServed(prismaClient, queueId, waitMinutes) {
  const existing = await prismaClient.queueStats.findUnique({ where: { queueId } });

  if (!existing) {
    return prismaClient.queueStats.create({
      data: { queueId, avgWaitMinutes: waitMinutes, servedCount: 1 },
    });
  }

  const newServedCount = existing.servedCount + 1;
  const newAvg =
    (existing.avgWaitMinutes * existing.servedCount + waitMinutes) / newServedCount;

  return prismaClient.queueStats.update({
    where: { queueId },
    data: { avgWaitMinutes: newAvg, servedCount: newServedCount },
  });
}

module.exports = {
  assignNextPosition,
  computePosition,
  computeEstimatedWait,
  recalculatePositions,
  updateQueueStatsOnServed,
};
