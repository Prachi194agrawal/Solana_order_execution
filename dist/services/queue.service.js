"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.queueService = exports.QueueService = void 0;
const bullmq_1 = require("bullmq");
const ioredis_1 = __importDefault(require("ioredis"));
const logger_1 = require("../utils/logger");
class QueueService {
    orderQueue;
    redis;
    constructor() {
        this.redis = new ioredis_1.default({
            host: process.env.REDIS_HOST || 'localhost',
            port: parseInt(process.env.REDIS_PORT || '6379'),
            maxRetriesPerRequest: null
        });
        this.orderQueue = new bullmq_1.Queue('orders', {
            connection: this.redis
        });
        this.setupQueueEvents();
    }
    async addOrderToQueue(order) {
        try {
            const job = await this.orderQueue.add('process-order', {
                orderId: order.id,
                order
            }, {
                delay: 0,
                attempts: 3,
                backoff: {
                    type: 'exponential',
                    delay: 2000
                }
            });
            logger_1.logger.info(`Order ${order.id} added to queue with job ID: ${job.id}`);
            return job;
        }
        catch (error) {
            logger_1.logger.error(`Failed to add order ${order.id} to queue:`, error);
            return null;
        }
    }
    async getQueueStatus() {
        try {
            const waiting = await this.orderQueue.getWaiting();
            const active = await this.orderQueue.getActive();
            const completed = await this.orderQueue.getCompleted();
            const failed = await this.orderQueue.getFailed();
            return {
                waiting: waiting.length,
                active: active.length,
                completed: completed.length,
                failed: failed.length,
                totalJobs: waiting.length + active.length + completed.length + failed.length
            };
        }
        catch (error) {
            logger_1.logger.error('Error getting queue status:', error);
            return null;
        }
    }
    async removeJob(jobId) {
        try {
            const job = await this.orderQueue.getJob(jobId);
            if (job) {
                await job.remove();
                logger_1.logger.info(`Job ${jobId} removed from queue`);
                return true;
            }
            return false;
        }
        catch (error) {
            logger_1.logger.error(`Error removing job ${jobId}:`, error);
            return false;
        }
    }
    async pauseQueue() {
        try {
            await this.orderQueue.pause();
            logger_1.logger.info('Order queue paused');
        }
        catch (error) {
            logger_1.logger.error('Error pausing queue:', error);
        }
    }
    async resumeQueue() {
        try {
            await this.orderQueue.resume();
            logger_1.logger.info('Order queue resumed');
        }
        catch (error) {
            logger_1.logger.error('Error resuming queue:', error);
        }
    }
    async cleanOldJobs(maxAge = 24 * 60 * 60 * 1000) {
        try {
            await this.orderQueue.clean(maxAge, 10, 'completed');
            await this.orderQueue.clean(maxAge, 10, 'failed');
            logger_1.logger.info(`Cleaned old jobs older than ${maxAge}ms`);
        }
        catch (error) {
            logger_1.logger.error('Error cleaning old jobs:', error);
        }
    }
    setupQueueEvents() {
        logger_1.logger.info('Queue event listeners configured');
    }
    async close() {
        try {
            await this.orderQueue.close();
            await this.redis.quit();
            logger_1.logger.info('Queue service closed');
        }
        catch (error) {
            logger_1.logger.error('Error closing queue service:', error);
        }
    }
}
exports.QueueService = QueueService;
exports.queueService = new QueueService();
//# sourceMappingURL=queue.service.js.map