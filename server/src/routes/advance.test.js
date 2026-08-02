const express = require('express');
const request = require('supertest');

jest.mock('../db', () => ({
  $transaction: jest.fn(),
  queueEntry: { findFirst: jest.fn() },
}));

const prisma = require('../db');
const advanceRouter = require('./advance');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(advanceRouter);
  return app;
}

describe('POST /queues/:queueId/advance', () => {
  const OLD_ENV = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...OLD_ENV, INTERNAL_API_KEY: 'secret' };
  });

  afterAll(() => {
    process.env = OLD_ENV;
  });

  it('rejects requests without a valid X-Internal-Api-Key header', async () => {
    const app = buildApp();
    const res = await request(app).post('/queues/q1/advance').send({});
    expect(res.status).toBe(401);
  });

  it('returns 404 when there are no waiting patients', async () => {
    prisma.queueEntry.findFirst.mockResolvedValue(null);
    const app = buildApp();
    const res = await request(app)
      .post('/queues/q1/advance')
      .set('X-Internal-Api-Key', 'secret')
      .send({});
    expect(res.status).toBe(404);
  });

  it('marks the front-of-queue entry served and recalculates positions', async () => {
    prisma.queueEntry.findFirst.mockResolvedValue({
      id: 'front-1',
      ticketNumber: 1,
      checkedInAt: new Date(Date.now() - 5 * 60000),
    });
    prisma.$transaction.mockImplementation(async (cb) => {
      const tx = {
        queueEntry: { update: jest.fn().mockResolvedValue({}), findMany: jest.fn().mockResolvedValue([]) },
        queueStats: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({}),
        },
        $queryRawUnsafe: jest.fn().mockResolvedValue([]),
      };
      return cb(tx);
    });

    const app = buildApp();
    const res = await request(app)
      .post('/queues/q1/advance')
      .set('X-Internal-Api-Key', 'secret')
      .send({});

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ticketId: 'front-1', status: 'served' });
  });

  it('supports marking a patient as no_show without updating wait stats', async () => {
    prisma.queueEntry.findFirst.mockResolvedValue({
      id: 'front-1',
      ticketNumber: 1,
      checkedInAt: new Date(),
    });
    let statsTouched = false;
    prisma.$transaction.mockImplementation(async (cb) => {
      const tx = {
        queueEntry: { update: jest.fn().mockResolvedValue({}), findMany: jest.fn().mockResolvedValue([]) },
        queueStats: {
          findUnique: jest.fn(() => {
            statsTouched = true;
            return Promise.resolve(null);
          }),
        },
        $queryRawUnsafe: jest.fn().mockResolvedValue([]),
      };
      return cb(tx);
    });

    const app = buildApp();
    const res = await request(app)
      .post('/queues/q1/advance')
      .set('X-Internal-Api-Key', 'secret')
      .send({ status: 'no_show' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('no_show');
    expect(statsTouched).toBe(false);
  });
});
