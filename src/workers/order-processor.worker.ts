import 'dotenv/config';
import { Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { DexRouterService } from '../services/dex-router.service';
import { orderService } from '../services/order.service';
import { OrderStatus, ExecutionOrder, DEXProvider } from '../types/order.types';
import { logger } from '../utils/logger';
import { sleep } from '../utils/helpers';

const connection = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  maxRetriesPerRequest: null
});

const dexRouter = new DexRouterService();

const MAX_RETRIES = 3;
const RETRY_DELAYS = [1000, 2000, 4000]; // Exponential backoff

const worker = new Worker(
  'orders',
  async (job: Job) => {
    const { orderId, order } = job.data;
    
    try {
      logger.info(`🔄 Processing order ${orderId} (Job: ${job.id})`);
      
      // Step 1: Set order to pending
      await orderService.updateOrderStatus(orderId, OrderStatus.PENDING);
      await sleep(100);

      // Step 2: Start DEX routing
      logger.info(`🔍 Step 2: DEX Routing for order ${orderId}`);
      await orderService.updateOrderStatus(orderId, OrderStatus.ROUTING);
      
      const routingResult = await dexRouter.getBestRoute(
        order.tokenIn.symbol,
        order.tokenOut.symbol,
        order.amountIn
      );

      if (!routingResult) {
        throw new Error('No routes found for the specified token pair');
      }

      // Store routing data
      await orderService.setRoutingData(orderId, {
        raydiumQuote: routingResult.raydiumQuote || undefined,
        meteoraQuote: routingResult.meteoraQuote || undefined,
        bestPrice: routingResult.bestQuote.price,
        priceImprovement: routingResult.priceImprovement
      });

      const selectedDex = routingResult.bestQuote.dex;
      await orderService.setSelectedDex(orderId, selectedDex);

      logger.info(`📊 DEX routing completed for order ${orderId}:`, {
        selectedDex,
        raydiumPrice: routingResult.raydiumQuote?.price,
        meteoraPrice: routingResult.meteoraQuote?.price,
        bestPrice: routingResult.bestQuote.price,
        priceImprovement: `${routingResult.priceImprovement.toFixed(2)}%`
      });

      // Small delay to show routing step
      await sleep(500);

      // Step 3: Build transaction
      logger.info(`🔨 Step 3: Building transaction for order ${orderId}`);
      await orderService.updateOrderStatus(orderId, OrderStatus.BUILDING);
      
      // Simulate transaction building time
      await sleep(800 + Math.random() * 400);

      // Step 4: Submit transaction
      logger.info(`📡 Step 4: Submitting transaction for order ${orderId}`);
      await orderService.updateOrderStatus(orderId, OrderStatus.SUBMITTED);
      
      // Execute the swap
      const executionResult = await dexRouter.executeSwap(
        selectedDex,
        order as ExecutionOrder,
        routingResult.bestQuote
      );

      if (!executionResult.success) {
        throw new Error(executionResult.error || 'Swap execution failed');
      }

      // Step 5: Confirm transaction
      logger.info(`✅ Step 5: Transaction confirmed for order ${orderId}`);
      await orderService.markOrderSuccess(orderId, {
        txHash: executionResult.txHash!,
        executedPrice: executionResult.executedPrice!,
        outputAmount: executionResult.outputAmount!,
        gasUsed: executionResult.gasUsed
      });

      const executionTime = Date.now() - new Date(order.createdAt).getTime();
      
      logger.info(`🎉 Order ${orderId} completed successfully in ${(executionTime / 1000).toFixed(2)}s`, {
        orderId,
        txHash: executionResult.txHash,
        dex: selectedDex,
        executedPrice: executionResult.executedPrice,
        outputAmount: executionResult.outputAmount,
        executionTimeMs: executionTime
      });

      return {
        orderId,
        success: true,
        txHash: executionResult.txHash,
        executedPrice: executionResult.executedPrice,
        outputAmount: executionResult.outputAmount,
        executionTime
      };
      
    } catch (error: any) {
      const errorMessage = error.message || 'Unknown error occurred';
      logger.error(`❌ Order ${orderId} failed:`, errorMessage);
      
      // Handle retries with exponential backoff
      const retryCount = await orderService.incrementRetryCount(orderId);
      
      if (retryCount < MAX_RETRIES) {
        const delayMs = RETRY_DELAYS[retryCount - 1] || 4000;
        logger.warn(`🔄 Retrying order ${orderId} (attempt ${retryCount}/${MAX_RETRIES}) after ${delayMs}ms delay`);
        
        await sleep(delayMs);
        
        // Re-queue the job for retry
        throw new Error(`Retry ${retryCount}/${MAX_RETRIES}: ${errorMessage}`);
      } else {
        // Max retries reached, mark as failed
        await orderService.markOrderFailed(orderId, `Failed after ${MAX_RETRIES} attempts: ${errorMessage}`);
        
        logger.error(`💀 Order ${orderId} permanently failed after ${MAX_RETRIES} attempts`);
        
        throw error;
      }
    }
  },
  {
    connection,
    concurrency: parseInt(process.env.MAX_CONCURRENT_ORDERS || '10'),
    limiter: {
      max: parseInt(process.env.ORDERS_PER_MINUTE || '100'),
      duration: 60000
    }
  }
);

// Worker event handlers
worker.on('completed', (job, result) => {
  logger.info(`✅ Job ${job.id} completed successfully:`, {
    orderId: result.orderId,
    txHash: result.txHash,
    executionTime: `${(result.executionTime / 1000).toFixed(2)}s`
  });
});

worker.on('failed', (job, err) => {
  logger.error(`❌ Job ${job?.id} failed:`, {
    error: err.message,
    orderId: job?.data?.orderId,
    attempts: job?.attemptsMade,
    maxAttempts: job?.opts?.attempts
  });
});

worker.on('active', (job) => {
  logger.info(`🔄 Job ${job.id} started processing order ${job.data.orderId}`);
});

worker.on('stalled', (jobId: string) => {
  logger.warn(`⏰ Job ${jobId} stalled`);
});

worker.on('error', (err) => {
  logger.error('❌ Worker error:', err);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('� SIGTERM received, closing order processor worker...');
  await worker.close();
  await connection.quit();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('📴 SIGINT received, closing order processor worker...');
  await worker.close();
  await connection.quit();
  process.exit(0);
});

// Log startup
logger.info('🚀 Order processor worker started and listening for orders...', {
  concurrency: parseInt(process.env.MAX_CONCURRENT_ORDERS || '10'),
  rateLimit: `${process.env.ORDERS_PER_MINUTE || '100'} orders/minute`,
  maxRetries: MAX_RETRIES,
  retryDelays: RETRY_DELAYS
});