import { PrismaClient } from '@prisma/client';
declare let prisma: PrismaClient | null;
export declare function getDatabase(): PrismaClient;
export declare function connectDatabase(): Promise<void>;
export declare function disconnectDatabase(): Promise<void>;
export declare function checkDatabaseHealth(): Promise<boolean>;
export { prisma };
