"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderRoutes = void 0;
const order_service_1 = require("../services/order.service");
const queue_service_1 = require("../services/queue.service");
const order_types_1 = require("../types/order.types");
const logger_1 = require("../utils/logger");
const helpers_1 = require("../utils/helpers");
const orderRoutes = async (fastify) => {
    fastify.post('/api/orders/execute', async (request, reply) => {
        try {
            const orderRequest = request.body;
            const validationErrors = (0, helpers_1.validateOrderRequest)(orderRequest);
            if (validationErrors.length > 0) {
                return reply.code(400).send({
                    error: 'Validation failed',
                    details: validationErrors
                });
            }
            if (orderRequest.type !== order_types_1.OrderType.MARKET) {
                return reply.code(400).send({
                    error: 'Only MARKET orders are currently supported',
                    supportedTypes: [order_types_1.OrderType.MARKET]
                });
            }
            const order = await order_service_1.orderService.createOrder(orderRequest);
            const job = await queue_service_1.queueService.addOrderToQueue(order);
            if (!job) {
                await order_service_1.orderService.markOrderFailed(order.id, 'Failed to queue order for processing');
                return reply.code(500).send({
                    error: 'Failed to queue order for processing',
                    orderId: order.id
                });
            }
            logger_1.logger.info(`🚀 Order ${order.id} queued for execution with job ID: ${job.id}`);
            return reply.send({
                success: true,
                order: {
                    id: order.id,
                    type: order.type,
                    status: order.status,
                    createdAt: order.createdAt
                },
                websocketUrl: `/api/orders/${order.id}/stream`,
                message: 'Order created and queued for execution. Connect to WebSocket for real-time updates.'
            });
        }
        catch (error) {
            logger_1.logger.error('❌ Error creating order:', error);
            return reply.code(500).send({
                error: 'Internal server error',
                message: error instanceof Error ? error.message : 'Unknown error'
            });
        }
    });
    fastify.get('/api/orders/:orderId/stream', { websocket: true }, async (connection, request) => {
        const { orderId } = request.params;
        try {
            const order = await order_service_1.orderService.getOrder(orderId);
            if (!order) {
                connection.send(JSON.stringify({
                    type: 'error',
                    error: 'Order not found',
                    timestamp: new Date().toISOString()
                }));
                connection.close();
                return;
            }
            logger_1.logger.info(`� WebSocket connected for order ${orderId}`);
            connection.send(JSON.stringify({
                type: 'order_status',
                orderId: order.id,
                status: order.status,
                timestamp: new Date().toISOString(),
                message: 'Connected to order status stream'
            }));
            const statusInterval = setInterval(async () => {
                try {
                    const currentOrder = await order_service_1.orderService.getOrder(orderId);
                    if (!currentOrder) {
                        clearInterval(statusInterval);
                        return;
                    }
                    const statusUpdate = {
                        type: 'status_update',
                        orderId: currentOrder.id,
                        status: currentOrder.status,
                        timestamp: new Date().toISOString(),
                        data: {}
                    };
                    switch (currentOrder.status) {
                        case order_types_1.OrderStatus.ROUTING:
                            if (currentOrder.routingData) {
                                statusUpdate.data = {
                                    message: 'Comparing DEX prices',
                                    raydiumQuote: currentOrder.routingData.raydiumQuote?.outputAmount,
                                    meteoraQuote: currentOrder.routingData.meteoraQuote?.outputAmount,
                                    bestPrice: currentOrder.routingData.bestPrice,
                                    priceImprovement: currentOrder.routingData.priceImprovement
                                };
                            }
                            break;
                        case order_types_1.OrderStatus.BUILDING:
                            statusUpdate.data = {
                                message: 'Building transaction',
                                selectedDex: currentOrder.selectedDex
                            };
                            break;
                        case order_types_1.OrderStatus.CONFIRMED:
                            statusUpdate.data = {
                                txHash: currentOrder.transactionSignature,
                                executedPrice: currentOrder.executionPrice,
                                outputAmount: currentOrder.actualAmountOut,
                                executionTime: currentOrder.executedAt ?
                                    currentOrder.executedAt.getTime() - currentOrder.createdAt.getTime() : null
                            };
                            clearInterval(statusInterval);
                            break;
                        case order_types_1.OrderStatus.FAILED:
                            statusUpdate.data = {
                                error: currentOrder.errorMessage,
                                retryCount: currentOrder.retryCount
                            };
                            clearInterval(statusInterval);
                            break;
                    }
                    connection.send(JSON.stringify(statusUpdate));
                }
                catch (error) {
                    logger_1.logger.error('Error streaming order status:', error);
                }
            }, 1000);
            connection.on('close', () => {
                clearInterval(statusInterval);
                logger_1.logger.info(`WebSocket connection closed for order: ${order.id}`);
            });
            connection.on('error', (error) => {
                clearInterval(statusInterval);
                logger_1.logger.error(`WebSocket error for order ${order.id}:`, error);
            });
        }
        catch (error) {
            logger_1.logger.error('Error in order execution route:', error);
            connection.send(JSON.stringify({
                type: 'error',
                message: 'Internal server error',
                timestamp: new Date().toISOString()
            }));
        }
    });
    fastify.get('/api/orders/:orderId', async (request, reply) => {
        try {
            const { orderId } = request.params;
            const order = await order_service_1.orderService.getOrder(orderId);
            if (!order) {
                return reply.code(404).send({
                    error: 'Order not found'
                });
            }
            reply.send({
                success: true,
                data: order
            });
        }
        catch (error) {
            logger_1.logger.error('Error fetching order:', error);
            reply.code(500).send({
                error: 'Internal server error'
            });
        }
    });
    fastify.get('/api/orders', async (request, reply) => {
        try {
            const { status, wallet, limit = 50, offset = 0 } = request.query;
            let orders = await order_service_1.orderService.getAllOrders();
            if (status) {
                orders = orders.filter((order) => order.status === status);
            }
            if (wallet) {
                orders = orders.filter((order) => order.walletAddress === wallet);
            }
            const total = orders.length;
            orders = orders.slice(offset, offset + limit);
            reply.send({
                success: true,
                data: {
                    orders,
                    pagination: {
                        total,
                        limit,
                        offset,
                        hasMore: offset + limit < total
                    }
                }
            });
        }
        catch (error) {
            logger_1.logger.error('Error fetching orders:', error);
            reply.code(500).send({
                error: 'Internal server error'
            });
        }
    });
    fastify.delete('/api/orders/:orderId', async (request, reply) => {
        try {
            const { orderId } = request.params;
            const order = await order_service_1.orderService.cancelOrder(orderId);
            if (!order) {
                return reply.code(404).send({
                    error: 'Order not found or cannot be cancelled'
                });
            }
            reply.send({
                success: true,
                data: order,
                message: 'Order cancelled successfully'
            });
        }
        catch (error) {
            logger_1.logger.error('Error cancelling order:', error);
            reply.code(500).send({
                error: 'Internal server error'
            });
        }
    });
    fastify.get('/api/orders/system/metrics', async (request, reply) => {
        try {
            const [orderMetrics, queueStatus] = await Promise.all([
                order_service_1.orderService.getQueueMetrics(),
                queue_service_1.queueService.getQueueStatus()
            ]);
            reply.send({
                success: true,
                data: {
                    orderMetrics,
                    queueStatus,
                    timestamp: new Date().toISOString()
                }
            });
        }
        catch (error) {
            logger_1.logger.error('Error getting system metrics:', error);
            reply.code(500).send({
                error: 'Internal server error'
            });
        }
    });
    fastify.get('/api/orders/health', async (request, reply) => {
        try {
            const metrics = await order_service_1.orderService.getQueueMetrics();
            const health = {
                status: 'healthy',
                uptime: process.uptime(),
                orders: {
                    total: metrics.totalProcessed,
                    processing: metrics.pending + metrics.routing + metrics.building + metrics.submitted,
                    completed: metrics.confirmed,
                    failed: metrics.failed
                },
                timestamp: new Date().toISOString()
            };
            reply.send(health);
        }
        catch (error) {
            logger_1.logger.error('Health check failed:', error);
            reply.code(503).send({
                status: 'unhealthy',
                error: 'Service unavailable',
                timestamp: new Date().toISOString()
            });
        }
    });
};
exports.orderRoutes = orderRoutes;
//# sourceMappingURL=orders.routes.js.map