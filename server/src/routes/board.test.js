const express = require('express');
const request = require('supertest');

jest.mock('../db', () => ({
  queueEntry: { findMany: jest.fn() },
}));

const prisma = require('../db');
const boardRouter = require('./board');

function buildApp() {
  const app = express();
  app.use(boardRouter);
  return app;
}

describe('GET /queues/:queueId/board', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns only ticketNumber and position — no patient-identifying fields (AC6)', async () => {
    prisma.queueEntry.findMany.mockResolvedValue([
      { ticketNumber: 3, positionSnapshot: 1 },
      { ticketNumber: 7, positionSnapshot: 2 },
    ]);

    const app = buildApp();
    const res = await request(app).get('/queues/q1/board');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      { ticketNumber: 3, position: 1 },
      { ticketNumber: 7, position: 2 },
    ]);

    const queryArg = prisma.queueEntry.findMany.mock.calls[0][0];
    expect(queryArg.select).toEqual({ ticketNumber: true, positionSnapshot: true });
    expect(queryArg.where).toEqual({ queueId: 'q1', status: 'waiting' });
  });

  it('returns an empty array when the queue has no waiting entries', async () => {
    prisma.queueEntry.findMany.mockResolvedValue([]);
    const app = buildApp();
    const res = await request(app).get('/queues/q1/board');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });
});
