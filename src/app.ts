import 'dotenv/config';
import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import cors from '@fastify/cors';
import Redis from 'ioredis';
import { orderRoutes } from './routes/orders.routes';
import { logger } from './utils/logger';
import { orderService } from './services/order.service';
import { connectDatabase } from './config/database';

const fastify = Fastify({
  logger: false // Using winston instead
});

// Redis connection
const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379')
});

// Attach Redis to fastify instance
fastify.decorate('redis', redis);

// Register plugins
fastify.register(cors, {
  origin: true
});

fastify.register(websocket);

// Health check
fastify.get('/health', async () => {
  return { status: 'ok', timestamp: new Date().toISOString() };
});

// Register routes
fastify.register(orderRoutes);

// Start server
const start = async () => {
  try {
    const port = parseInt(process.env.PORT || '3000');
    await connectDatabase().catch(()=>{});
    await orderService.hydrateFromDatabase();
    await fastify.listen({ port, host: '0.0.0.0' });
    
    logger.info(`🚀 Server running on http://localhost:${port}`);
    logger.info(`📊 Health check: http://localhost:${port}/health`);
    logger.info(`📡 WebSocket: ws://localhost:${port}/api/orders/:orderId/stream`);
  } catch (err) {
    logger.error('Failed to start server:', err);
    process.exit(1);
  }
};

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully...');
  await fastify.close();
  await redis.quit();
  process.exit(0);
});

start();
