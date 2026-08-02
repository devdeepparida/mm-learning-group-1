const express = require('express');
const request = require('supertest');
const { Prisma } = require('@prisma/client');

jest.mock('../db', () => ({
  $transaction: jest.fn(),
  queueEntry: {
    findFirst: jest.fn(),
    findUnique: jest.fn(),
    count: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  queueStats: {
    findUnique: jest.fn(),
  },
}));

jest.mock('../services/appointmentMatcher', () => ({
  findMatchingAppointment: jest.fn(),
}));

const prisma = require('../db');
const { findMatchingAppointment } = require('../services/appointmentMatcher');
const checkinsRouter = require('./checkins');

function buildApp() {
  const app = express();
  app.use(express.json());
  app.use(checkinsRouter);
  // Minimal error handler so thrown errors surface as JSON in tests.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    res.status(500).json({ error: 'internal', detail: err.message });
  });
  return app;
}

describe('POST /checkins', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 400 when required fields are missing', async () => {
    const app = buildApp();
    const res = await request(app).post('/checkins').send({ queueId: 'q1' });
    expect(res.status).toBe(400);
  });

  it('returns 404 with a non-technical error on no match (AC2)', async () => {
    findMatchingAppointment.mockResolvedValue(null);
    const app = buildApp();

    const res = await request(app)
      .post('/checkins')
      .send({ queueId: 'q1', patientName: 'Nobody', dateOfBirth: '2000-01-01' });

    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/couldn't find/i);
  });

  it('creates a ticket and returns 201 on a successful match (AC1)', async () => {
    findMatchingAppointment.mockResolvedValue({ id: 'appt-1' });
    prisma.$transaction.mockImplementation(async (cb) => {
      const tx = {
        queueEntry: {
          findFirst: jest.fn().mockResolvedValue(null),
          count: jest.fn().mockResolvedValue(0),
          create: jest.fn().mockResolvedValue({
            id: 'ticket-1',
            ticketNumber: 1,
            positionSnapshot: 1,
            status: 'waiting',
          }),
        },
      };
      return cb(tx);
    });
    prisma.queueStats.findUnique.mockResolvedValue({ avgWaitMinutes: 5 });

    const app = buildApp();
    const res = await request(app)
      .post('/checkins')
      .send({ queueId: 'q1', patientName: 'Jane Smith', dateOfBirth: '1990-04-12' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ ticketId: 'ticket-1', position: 1, status: 'waiting' });
  });

  it('returns the existing ticket with 200 on a duplicate check-in (AC4)', async () => {
    findMatchingAppointment.mockResolvedValue({ id: 'appt-1' });

    const uniqueViolation = new Prisma.PrismaClientKnownRequestError('duplicate', {
      code: 'P2002',
      clientVersion: '5.22.0',
    });
    prisma.$transaction.mockRejectedValue(uniqueViolation);
    prisma.queueEntry.findFirst.mockResolvedValue({
      id: 'existing-ticket',
      ticketNumber: 1,
      positionSnapshot: 2,
      status: 'waiting',
    });
    prisma.queueStats.findUnique.mockResolvedValue({ avgWaitMinutes: 5 });

    const app = buildApp();
    const res = await request(app)
      .post('/checkins')
      .send({ queueId: 'q1', confirmationCode: 'ABC123' });

    expect(res.status).toBe(200);
    expect(res.body.ticketId).toBe('existing-ticket');
  });
});

describe('GET /checkins/:ticketId', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 404 for an unknown ticket', async () => {
    prisma.queueEntry.findUnique.mockResolvedValue(null);
    const app = buildApp();
    const res = await request(app).get('/checkins/nope');
    expect(res.status).toBe(404);
  });

  it('returns 404 for a cancelled ticket', async () => {
    prisma.queueEntry.findUnique.mockResolvedValue({ id: 't1', status: 'cancelled' });
    const app = buildApp();
    const res = await request(app).get('/checkins/t1');
    expect(res.status).toBe(404);
  });

  it('returns position/estimatedWaitMin/status for a waiting ticket', async () => {
    prisma.queueEntry.findUnique.mockResolvedValue({
      id: 't1',
      queueId: 'q1',
      ticketNumber: 3,
      positionSnapshot: 2,
      status: 'waiting',
    });
    prisma.queueStats.findUnique.mockResolvedValue({ avgWaitMinutes: 4 });

    const app = buildApp();
    const res = await request(app).get('/checkins/t1');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ticketId: 't1', position: 2, status: 'waiting', estimatedWaitMin: 4 });
  });
});

describe('DELETE /checkins/:ticketId', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 404 when the ticket is not waiting/does not exist', async () => {
    prisma.queueEntry.findUnique.mockResolvedValue(null);
    const app = buildApp();
    const res = await request(app).delete('/checkins/nope');
    expect(res.status).toBe(404);
  });

  it('cancels the ticket and recalculates positions, returning 204 (AC5)', async () => {
    prisma.queueEntry.findUnique.mockResolvedValue({ id: 't1', queueId: 'q1', status: 'waiting' });
    prisma.$transaction.mockImplementation(async (cb) => {
      const tx = {
        queueEntry: {
          update: jest.fn().mockResolvedValue({}),
          findMany: jest.fn().mockResolvedValue([]),
        },
        $queryRawUnsafe: jest.fn().mockResolvedValue([]),
      };
      return cb(tx);
    });

    const app = buildApp();
    const res = await request(app).delete('/checkins/t1');

    expect(res.status).toBe(204);
  });
});
