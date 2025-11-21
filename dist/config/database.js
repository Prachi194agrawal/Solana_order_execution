"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.prisma = void 0;
exports.getDatabase = getDatabase;
exports.connectDatabase = connectDatabase;
exports.disconnectDatabase = disconnectDatabase;
exports.checkDatabaseHealth = checkDatabaseHealth;
const client_1 = require("@prisma/client");
const logger_1 = require("../utils/logger");
let prisma = null;
exports.prisma = prisma;
function getDatabase() {
    if (!prisma) {
        exports.prisma = prisma = new client_1.PrismaClient({
            log: ['query', 'error', 'info', 'warn'],
        });
        logger_1.logger.info('Database connection initialized');
    }
    return prisma;
}
async function connectDatabase() {
    try {
        const db = getDatabase();
        await db.$connect();
        logger_1.logger.info('✅ Database connected successfully');
    }
    catch (error) {
        logger_1.logger.error('❌ Failed to connect to database:', error);
        throw error;
    }
}
async function disconnectDatabase() {
    try {
        if (prisma) {
            await prisma.$disconnect();
            exports.prisma = prisma = null;
            logger_1.logger.info('Database disconnected');
        }
    }
    catch (error) {
        logger_1.logger.error('Error disconnecting from database:', error);
    }
}
async function checkDatabaseHealth() {
    try {
        const db = getDatabase();
        await db.$queryRaw `SELECT 1`;
        return true;
    }
    catch (error) {
        logger_1.logger.error('Database health check failed:', error);
        return false;
    }
}
//# sourceMappingURL=database.js.map