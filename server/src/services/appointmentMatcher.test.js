const { findMatchingAppointment } = require('./appointmentMatcher');

describe('appointmentMatcher', () => {
  it('matches by confirmationCode when provided, scoped to queueId + today', async () => {
    const found = { id: 'appt-1' };
    const prismaClient = {
      appointment: { findFirst: jest.fn().mockResolvedValue(found) },
    };

    const result = await findMatchingAppointment(prismaClient, {
      queueId: 'q1',
      confirmationCode: 'ABC123',
    });

    expect(result).toBe(found);
    const callArg = prismaClient.appointment.findFirst.mock.calls[0][0];
    expect(callArg.where.queueId).toBe('q1');
    expect(callArg.where.confirmationCode).toBe('ABC123');
    expect(callArg.where.visitDate).toBeDefined();
  });

  it('matches by name+DOB (case-insensitive) when no confirmation code given', async () => {
    const found = { id: 'appt-2' };
    const prismaClient = {
      appointment: { findFirst: jest.fn().mockResolvedValue(found) },
    };

    const result = await findMatchingAppointment(prismaClient, {
      queueId: 'q1',
      patientName: 'jane smith',
      dateOfBirth: '1990-04-12',
    });

    expect(result).toBe(found);
    const callArg = prismaClient.appointment.findFirst.mock.calls[0][0];
    expect(callArg.where.patientName).toEqual({ equals: 'jane smith', mode: 'insensitive' });
  });

  it('returns null (no match) when neither confirmationCode nor name+DOB are provided', async () => {
    const prismaClient = {
      appointment: { findFirst: jest.fn() },
    };

    const result = await findMatchingAppointment(prismaClient, { queueId: 'q1' });

    expect(result).toBeNull();
    expect(prismaClient.appointment.findFirst).not.toHaveBeenCalled();
  });

  it('returns null when Prisma finds no matching row', async () => {
    const prismaClient = {
      appointment: { findFirst: jest.fn().mockResolvedValue(null) },
    };

    const result = await findMatchingAppointment(prismaClient, {
      queueId: 'q1',
      confirmationCode: 'DOES-NOT-EXIST',
    });

    expect(result).toBeNull();
  });
});
