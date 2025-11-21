import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

// Global database connection instance
let prisma: PrismaClient | null = null;

/**
 * Get or create Prisma client instance
 */
export function getDatabase(): PrismaClient {
  if (!prisma) {
    prisma = new PrismaClient({
      log: ['query', 'error', 'info', 'warn'],
    });

    logger.info('Database connection initialized');
  }

  return prisma;
}

/**
 * Connect to database and run migrations if needed
 */
export async function connectDatabase(): Promise<void> {
  try {
    const db = getDatabase();
    await db.$connect();
    logger.info('✅ Database connected successfully');
  } catch (error) {
    logger.error('❌ Failed to connect to database:', error);
    throw error;
  }
}

/**
 * Disconnect from database
 */
export async function disconnectDatabase(): Promise<void> {
  try {
    if (prisma) {
      await prisma.$disconnect();
      prisma = null;
      logger.info('Database disconnected');
    }
  } catch (error) {
    logger.error('Error disconnecting from database:', error);
  }
}

/**
 * Check database health
 */
export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    const db = getDatabase();
    await db.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    logger.error('Database health check failed:', error);
    return false;
  }
}

// Export the database instance
export { prisma };