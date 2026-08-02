const {
  assignNextPosition,
  computePosition,
  computeEstimatedWait,
  recalculatePositions,
  updateQueueStatsOnServed,
} = require('./queueService');

describe('queueService', () => {
  describe('assignNextPosition', () => {
    it('assigns ticketNumber = last + 1 and position = waitingCount + 1', async () => {
      const prismaClient = {
        queueEntry: {
          findFirst: jest.fn().mockResolvedValue({ ticketNumber: 5 }),
          count: jest.fn().mockResolvedValue(2),
          create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'e1', ...data })),
        },
      };

      const entry = await assignNextPosition(prismaClient, {
        queueId: 'q1',
        appointmentId: 'a1',
      });

      expect(entry.ticketNumber).toBe(6);
      expect(entry.positionSnapshot).toBe(3);
      expect(prismaClient.queueEntry.create).toHaveBeenCalledWith({
        data: {
          queueId: 'q1',
          appointmentId: 'a1',
          ticketNumber: 6,
          status: 'waiting',
          positionSnapshot: 3,
        },
      });
    });

    it('starts ticketNumber at 1 when the queue is empty', async () => {
      const prismaClient = {
        queueEntry: {
          findFirst: jest.fn().mockResolvedValue(null),
          count: jest.fn().mockResolvedValue(0),
          create: jest.fn().mockImplementation(({ data }) => Promise.resolve({ id: 'e1', ...data })),
        },
      };

      const entry = await assignNextPosition(prismaClient, { queueId: 'q1', appointmentId: null });

      expect(entry.ticketNumber).toBe(1);
      expect(entry.positionSnapshot).toBe(1);
    });
  });

  describe('computePosition', () => {
    it('returns count of earlier waiting entries + 1', async () => {
      const prismaClient = {
        queueEntry: { count: jest.fn().mockResolvedValue(3) },
      };

      const position = await computePosition(prismaClient, 'q1', new Date());

      expect(position).toBe(4);
      expect(prismaClient.queueEntry.count).toHaveBeenCalledWith({
        where: { queueId: 'q1', status: 'waiting', checkedInAt: { lt: expect.any(Date) } },
      });
    });
  });

  describe('computeEstimatedWait', () => {
    it('multiplies avgWaitMinutes by patients ahead (position - 1)', async () => {
      const prismaClient = {
        queueStats: { findUnique: jest.fn().mockResolvedValue({ avgWaitMinutes: 5 }) },
      };

      const wait = await computeEstimatedWait(prismaClient, 'q1', 4);

      expect(wait).toBe(15);
    });

    it('defaults to 0 when no QueueStats row exists yet', async () => {
      const prismaClient = {
        queueStats: { findUnique: jest.fn().mockResolvedValue(null) },
      };

      const wait = await computeEstimatedWait(prismaClient, 'q1', 4);

      expect(wait).toBe(0);
    });

    it('never returns a negative wait for position 1 (no one ahead)', async () => {
      const prismaClient = {
        queueStats: { findUnique: jest.fn().mockResolvedValue({ avgWaitMinutes: 5 }) },
      };

      const wait = await computeEstimatedWait(prismaClient, 'q1', 1);

      expect(wait).toBe(0);
    });
  });

  describe('recalculatePositions', () => {
    it('re-numbers remaining waiting entries by checkedInAt order, inside a transaction', async () => {
      const entries = [
        { id: 'e1', checkedInAt: new Date('2026-01-01T10:00:00Z') },
        { id: 'e2', checkedInAt: new Date('2026-01-01T10:05:00Z') },
      ];

      const tx = {
        $queryRawUnsafe: jest.fn().mockResolvedValue([]),
        queueEntry: {
          findMany: jest.fn().mockResolvedValue(entries),
          update: jest.fn().mockResolvedValue({}),
        },
      };

      const prismaClient = {
        $transaction: jest.fn().mockImplementation((cb) => cb(tx)),
      };

      const count = await recalculatePositions(prismaClient, 'q1');

      expect(count).toBe(2);
      expect(tx.$queryRawUnsafe).toHaveBeenCalled();
      expect(tx.queueEntry.update).toHaveBeenCalledWith({
        where: { id: 'e1' },
        data: { positionSnapshot: 1 },
      });
      expect(tx.queueEntry.update).toHaveBeenCalledWith({
        where: { id: 'e2' },
        data: { positionSnapshot: 2 },
      });
    });

    it('runs inline (no nested transaction) when already given a transaction client', async () => {
      const tx = {
        $queryRawUnsafe: jest.fn().mockResolvedValue([]),
        queueEntry: {
          findMany: jest.fn().mockResolvedValue([]),
          update: jest.fn(),
        },
      };

      const count = await recalculatePositions(tx, 'q1');

      expect(count).toBe(0);
    });
  });

  describe('updateQueueStatsOnServed', () => {
    it('creates QueueStats with servedCount=1 on first served entry', async () => {
      const prismaClient = {
        queueStats: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({}),
        },
      };

      await updateQueueStatsOnServed(prismaClient, 'q1', 10);

      expect(prismaClient.queueStats.create).toHaveBeenCalledWith({
        data: { queueId: 'q1', avgWaitMinutes: 10, servedCount: 1 },
      });
    });

    it('computes an incremental rolling average on subsequent served entries', async () => {
      const prismaClient = {
        queueStats: {
          findUnique: jest.fn().mockResolvedValue({ avgWaitMinutes: 10, servedCount: 1 }),
          update: jest.fn().mockResolvedValue({}),
        },
      };

      await updateQueueStatsOnServed(prismaClient, 'q1', 20);

      expect(prismaClient.queueStats.update).toHaveBeenCalledWith({
        where: { queueId: 'q1' },
        data: { avgWaitMinutes: 15, servedCount: 2 },
      });
    });
  });
});
