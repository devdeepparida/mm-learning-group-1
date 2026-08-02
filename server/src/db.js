const { PrismaClient } = require('@prisma/client');

// Single shared Prisma Client instance for the process.
const prisma = new PrismaClient();

module.exports = prisma;
