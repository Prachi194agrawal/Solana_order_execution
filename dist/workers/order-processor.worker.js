"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const bullmq_1 = require("bullmq");
const ioredis_1 = __importDefault(require("ioredis"));
const dex_router_service_1 = require("../services/dex-router.service");
const order_service_1 = require("../services/order.service");
const order_types_1 = require("../types/order.types");
const logger_1 = require("../utils/logger");
const helpers_1 = require("../utils/helpers");
const connection = new ioredis_1.default({
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    maxRetriesPerRequest: null
});
const dexRouter = new dex_router_service_1.DexRouterService();
const MAX_RETRIES = 3;
const RETRY_DELAYS = [1000, 2000, 4000];
const worker = new bullmq_1.Worker('orders', async (job) => {
    const { orderId, order } = job.data;
    try {
        logger_1.logger.info(`🔄 Processing order ${orderId} (Job: ${job.id})`);
        await order_service_1.orderService.updateOrderStatus(orderId, order_types_1.OrderStatus.PENDING);
        await (0, helpers_1.sleep)(100);
        logger_1.logger.info(`🔍 Step 2: DEX Routing for order ${orderId}`);
        await order_service_1.orderService.updateOrderStatus(orderId, order_types_1.OrderStatus.ROUTING);
        const routingResult = await dexRouter.getBestRoute(order.tokenIn.symbol, order.tokenOut.symbol, order.amountIn);
        if (!routingResult) {
            throw new Error('No routes found for the specified token pair');
        }
        await order_service_1.orderService.setRoutingData(orderId, {
            raydiumQuote: routingResult.raydiumQuote || undefined,
            meteoraQuote: routingResult.meteoraQuote || undefined,
            bestPrice: routingResult.bestQuote.price,
            priceImprovement: routingResult.priceImprovement
        });
        const selectedDex = routingResult.bestQuote.dex;
        await order_service_1.orderService.setSelectedDex(orderId, selectedDex);
        logger_1.logger.info(`📊 DEX routing completed for order ${orderId}:`, {
            selectedDex,
            raydiumPrice: routingResult.raydiumQuote?.price,
            meteoraPrice: routingResult.meteoraQuote?.price,
            bestPrice: routingResult.bestQuote.price,
            priceImprovement: `${routingResult.priceImprovement.toFixed(2)}%`
        });
        await (0, helpers_1.sleep)(500);
        logger_1.logger.info(`🔨 Step 3: Building transaction for order ${orderId}`);
        await order_service_1.orderService.updateOrderStatus(orderId, order_types_1.OrderStatus.BUILDING);
        await (0, helpers_1.sleep)(800 + Math.random() * 400);
        logger_1.logger.info(`📡 Step 4: Submitting transaction for order ${orderId}`);
        await order_service_1.orderService.updateOrderStatus(orderId, order_types_1.OrderStatus.SUBMITTED);
        const executionResult = await dexRouter.executeSwap(selectedDex, order, routingResult.bestQuote);
        if (!executionResult.success) {
            throw new Error(executionResult.error || 'Swap execution failed');
        }
        logger_1.logger.info(`✅ Step 5: Transaction confirmed for order ${orderId}`);
        await order_service_1.orderService.markOrderSuccess(orderId, {
            txHash: executionResult.txHash,
            executedPrice: executionResult.executedPrice,
            outputAmount: executionResult.outputAmount,
            gasUsed: executionResult.gasUsed
        });
        const executionTime = Date.now() - new Date(order.createdAt).getTime();
        logger_1.logger.info(`🎉 Order ${orderId} completed successfully in ${(executionTime / 1000).toFixed(2)}s`, {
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
    }
    catch (error) {
        const errorMessage = error.message || 'Unknown error occurred';
        logger_1.logger.error(`❌ Order ${orderId} failed:`, errorMessage);
        const retryCount = await order_service_1.orderService.incrementRetryCount(orderId);
        if (retryCount < MAX_RETRIES) {
            const delayMs = RETRY_DELAYS[retryCount - 1] || 4000;
            logger_1.logger.warn(`🔄 Retrying order ${orderId} (attempt ${retryCount}/${MAX_RETRIES}) after ${delayMs}ms delay`);
            await (0, helpers_1.sleep)(delayMs);
            throw new Error(`Retry ${retryCount}/${MAX_RETRIES}: ${errorMessage}`);
        }
        else {
            await order_service_1.orderService.markOrderFailed(orderId, `Failed after ${MAX_RETRIES} attempts: ${errorMessage}`);
            logger_1.logger.error(`💀 Order ${orderId} permanently failed after ${MAX_RETRIES} attempts`);
            throw error;
        }
    }
}, {
    connection,
    concurrency: parseInt(process.env.MAX_CONCURRENT_ORDERS || '10'),
    limiter: {
        max: parseInt(process.env.ORDERS_PER_MINUTE || '100'),
        duration: 60000
    }
});
worker.on('completed', (job, result) => {
    logger_1.logger.info(`✅ Job ${job.id} completed successfully:`, {
        orderId: result.orderId,
        txHash: result.txHash,
        executionTime: `${(result.executionTime / 1000).toFixed(2)}s`
    });
});
worker.on('failed', (job, err) => {
    logger_1.logger.error(`❌ Job ${job?.id} failed:`, {
        error: err.message,
        orderId: job?.data?.orderId,
        attempts: job?.attemptsMade,
        maxAttempts: job?.opts?.attempts
    });
});
worker.on('active', (job) => {
    logger_1.logger.info(`🔄 Job ${job.id} started processing order ${job.data.orderId}`);
});
worker.on('stalled', (jobId) => {
    logger_1.logger.warn(`⏰ Job ${jobId} stalled`);
});
worker.on('error', (err) => {
    logger_1.logger.error('❌ Worker error:', err);
});
process.on('SIGTERM', async () => {
    logger_1.logger.info('� SIGTERM received, closing order processor worker...');
    await worker.close();
    await connection.quit();
    process.exit(0);
});
process.on('SIGINT', async () => {
    logger_1.logger.info('📴 SIGINT received, closing order processor worker...');
    await worker.close();
    await connection.quit();
    process.exit(0);
});
logger_1.logger.info('🚀 Order processor worker started and listening for orders...', {
    concurrency: parseInt(process.env.MAX_CONCURRENT_ORDERS || '10'),
    rateLimit: `${process.env.ORDERS_PER_MINUTE || '100'} orders/minute`,
    maxRetries: MAX_RETRIES,
    retryDelays: RETRY_DELAYS
});
//# sourceMappingURL=order-processor.worker.js.map