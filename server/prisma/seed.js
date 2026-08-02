// Seed script for the stub/interim Appointment table (Open Question #1
// resolution in docs/architecture.md). Populates representative name+DOB
// and confirmation-code combinations for local/dev/test use, scoped to a
// couple of queueIds, plus a boundary case (an appointment NOT for today)
// to exercise the "today only" matching rule.

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

function todayDateOnly() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function daysFromToday(offset) {
  const d = todayDateOnly();
  d.setUTCDate(d.getUTCDate() + offset);
  return d;
}

const QUEUE_A = 'clinic-a-main';
const QUEUE_B = 'clinic-b-main';

async function main() {
  const today = todayDateOnly();

  const appointments = [
    {
      patientName: 'Jane Smith',
      dateOfBirth: new Date('1990-04-12'),
      confirmationCode: 'ABC123',
      queueId: QUEUE_A,
      visitDate: today,
    },
    {
      patientName: 'John Doe',
      dateOfBirth: new Date('1985-11-02'),
      confirmationCode: null,
      queueId: QUEUE_A,
      visitDate: today,
    },
    {
      patientName: 'Maria Garcia',
      dateOfBirth: new Date('1978-01-30'),
      confirmationCode: 'XYZ789',
      queueId: QUEUE_A,
      visitDate: today,
    },
    {
      patientName: 'Ahmed Khan',
      dateOfBirth: new Date('2001-07-19'),
      confirmationCode: null,
      queueId: QUEUE_B,
      visitDate: today,
    },
    {
      patientName: 'Priya Patel',
      dateOfBirth: new Date('1995-09-08'),
      confirmationCode: 'QUEB01',
      queueId: QUEUE_B,
      visitDate: today,
    },
    // Boundary case: visitDate is NOT today — should never match a
    // today-only check-in attempt.
    {
      patientName: 'Not Today Nguyen',
      dateOfBirth: new Date('1999-03-03'),
      confirmationCode: 'OLD001',
      queueId: QUEUE_A,
      visitDate: daysFromToday(-1),
    },
    {
      patientName: 'Future Fischer',
      dateOfBirth: new Date('1988-06-21'),
      confirmationCode: 'FUT001',
      queueId: QUEUE_A,
      visitDate: daysFromToday(1),
    },
  ];

  for (const appt of appointments) {
    await prisma.appointment.create({ data: appt });
  }

  // eslint-disable-next-line no-console
  console.log(`Seeded ${appointments.length} Appointment records across queues: ${QUEUE_A}, ${QUEUE_B}`);
}

main()
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
