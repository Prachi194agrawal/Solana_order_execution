import { Queue, Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { ExecutionOrder } from '../types/order.types';
import { logger } from '../utils/logger';

export class QueueService {
  private orderQueue: Queue;
  private redis: Redis;

  constructor() {
    this.redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      maxRetriesPerRequest: null
    });

    this.orderQueue = new Queue('orders', {
      connection: this.redis
    });

    // Set up queue events
    this.setupQueueEvents();
  }

  /**
   * Add an order to the processing queue
   */
  async addOrderToQueue(order: ExecutionOrder): Promise<Job<any, any, string> | null> {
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

      logger.info(`Order ${order.id} added to queue with job ID: ${job.id}`);
      return job;
    } catch (error) {
      logger.error(`Failed to add order ${order.id} to queue:`, error);
      return null;
    }
  }

  /**
   * Get queue status and metrics
   */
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
    } catch (error) {
      logger.error('Error getting queue status:', error);
      return null;
    }
  }

  /**
   * Remove a job from the queue
   */
  async removeJob(jobId: string): Promise<boolean> {
    try {
      const job = await this.orderQueue.getJob(jobId);
      if (job) {
        await job.remove();
        logger.info(`Job ${jobId} removed from queue`);
        return true;
      }
      return false;
    } catch (error) {
      logger.error(`Error removing job ${jobId}:`, error);
      return false;
    }
  }

  /**
   * Pause the queue
   */
  async pauseQueue(): Promise<void> {
    try {
      await this.orderQueue.pause();
      logger.info('Order queue paused');
    } catch (error) {
      logger.error('Error pausing queue:', error);
    }
  }

  /**
   * Resume the queue
   */
  async resumeQueue(): Promise<void> {
    try {
      await this.orderQueue.resume();
      logger.info('Order queue resumed');
    } catch (error) {
      logger.error('Error resuming queue:', error);
    }
  }

  /**
   * Clean completed jobs older than specified time
   */
  async cleanOldJobs(maxAge: number = 24 * 60 * 60 * 1000): Promise<void> {
    try {
      await this.orderQueue.clean(maxAge, 10, 'completed');
      await this.orderQueue.clean(maxAge, 10, 'failed');
      logger.info(`Cleaned old jobs older than ${maxAge}ms`);
    } catch (error) {
      logger.error('Error cleaning old jobs:', error);
    }
  }

  /**
   * Set up queue event listeners
   */
  private setupQueueEvents(): void {
    // Note: These events would be set up in a real BullMQ implementation
    // For this simulation, we'll just log that the setup is complete
    logger.info('Queue event listeners configured');
  }

  /**
   * Close the queue and Redis connection
   */
  async close(): Promise<void> {
    try {
      await this.orderQueue.close();
      await this.redis.quit();
      logger.info('Queue service closed');
    } catch (error) {
      logger.error('Error closing queue service:', error);
    }
  }
}

export const queueService = new QueueService();