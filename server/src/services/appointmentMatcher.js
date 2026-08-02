// Appointment Matcher — looks up an Appointment record by name+DOB or
// confirmation code, scoped to today's visitDate and a queueId.
//
// Design note (docs/architecture.md, Open Question #1 resolution): this
// module owns the interim stub/seed Appointment table behind a single
// exported function so a future real booking-system integration can swap
// the data-access implementation without changing callers (the checkins
// route, T8) or the API surface.

function startOfDay(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function endOfDay(date) {
  const start = startOfDay(date);
  return new Date(start.getTime() + 24 * 60 * 60 * 1000);
}

function normalizeDob(dob) {
  if (dob instanceof Date) return dob;
  return new Date(dob);
}

/**
 * Finds a single Appointment matching either:
 *   - { patientName, dateOfBirth } (case-insensitive name match), or
 *   - { confirmationCode }
 * scoped to the given queueId and today's visitDate.
 *
 * Returns the Appointment record, or null if no match (AC2: "no match" must
 * be distinguishable from a real error).
 */
async function findMatchingAppointment(prismaClient, { queueId, patientName, dateOfBirth, confirmationCode }) {
  const now = new Date();
  const dayStart = startOfDay(now);
  const dayEnd = endOfDay(now);

  const baseWhere = {
    queueId,
    visitDate: { gte: dayStart, lt: dayEnd },
  };

  if (confirmationCode) {
    return prismaClient.appointment.findFirst({
      where: { ...baseWhere, confirmationCode },
    });
  }

  if (patientName && dateOfBirth) {
    const dob = normalizeDob(dateOfBirth);
    return prismaClient.appointment.findFirst({
      where: {
        ...baseWhere,
        dateOfBirth: dob,
        patientName: { equals: patientName, mode: 'insensitive' },
      },
    });
  }

  return null;
}

module.exports = {
  findMatchingAppointment,
};
