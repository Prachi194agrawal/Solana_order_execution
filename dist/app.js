"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const fastify_1 = __importDefault(require("fastify"));
const websocket_1 = __importDefault(require("@fastify/websocket"));
const cors_1 = __importDefault(require("@fastify/cors"));
const ioredis_1 = __importDefault(require("ioredis"));
const orders_routes_1 = require("./routes/orders.routes");
const logger_1 = require("./utils/logger");
const fastify = (0, fastify_1.default)({
    logger: false
});
const redis = new ioredis_1.default({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379')
});
fastify.decorate('redis', redis);
fastify.register(cors_1.default, {
    origin: true
});
fastify.register(websocket_1.default);
fastify.get('/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
});
fastify.register(orders_routes_1.orderRoutes);
const start = async () => {
    try {
        const port = parseInt(process.env.PORT || '3000');
        await fastify.listen({ port, host: '0.0.0.0' });
        logger_1.logger.info(`🚀 Server running on http://localhost:${port}`);
        logger_1.logger.info(`📊 Health check: http://localhost:${port}/health`);
        logger_1.logger.info(`📡 WebSocket: ws://localhost:${port}/api/orders/:orderId/stream`);
    }
    catch (err) {
        logger_1.logger.error('Failed to start server:', err);
        process.exit(1);
    }
};
process.on('SIGTERM', async () => {
    logger_1.logger.info('SIGTERM received, shutting down gracefully...');
    await fastify.close();
    await redis.quit();
    process.exit(0);
});
start();
//# sourceMappingURL=app.js.map