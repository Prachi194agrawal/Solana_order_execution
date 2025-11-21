import { FastifyPluginAsync } from 'fastify';
import { orderService } from '../services/order.service';
import { queueService } from '../services/queue.service';
import { OrderRequest, OrderStatus, OrderType, ExecutionOrder } from '../types/order.types';
import { logger } from '../utils/logger';
import { validateOrderRequest } from '../utils/helpers';

export const orderRoutes: FastifyPluginAsync = async (fastify) => {
  // New REST POST to create order (spec compliance) returning orderId; client then opens WS
  fastify.post<{ Body: OrderRequest }>('/api/orders/execute', async (request, reply) => {
    const body = request.body;
    const errors = validateOrderRequest(body);
    if (errors.length) return reply.code(400).send({ success: false, errors });
    if (body.type !== OrderType.MARKET) return reply.code(400).send({ success: false, error: 'Only MARKET orders supported' });
    try {
      const order = await orderService.createOrder(body);
      const job = await queueService.addOrderToQueue(order);
      if (!job) {
        await orderService.markOrderFailed(order.id, 'Queue enqueue failed');
        return reply.code(500).send({ success: false, error: 'Failed to enqueue order' });
      }
      return reply.send({ success: true, orderId: order.id, status: order.status, websocket: `/api/orders/execute?orderId=${order.id}` });
    } catch (e:any) {
      logger.error('Order creation failed', e);
      return reply.code(500).send({ success: false, error: 'Internal server error' });
    }
  });

  // WebSocket endpoint that can either create order (legacy flow) or stream existing order by orderId param
  fastify.get('/api/orders/execute', { websocket: true }, async (connection, request) => {
    let order: ExecutionOrder | null = null;
    let statusInterval: NodeJS.Timeout | null = null;
    const existingOrderId = (request.query as any).orderId as string | undefined;

    const closeStream = () => { if (statusInterval) clearInterval(statusInterval); statusInterval = null; };

    async function startStreaming(activeOrder: ExecutionOrder) {
      statusInterval = setInterval(async () => {
        try {
          const current = await orderService.getOrder(activeOrder.id);
          if (!current) return;
          const payload: any = { type: 'status_update', orderId: current.id, status: current.status, timestamp: new Date().toISOString(), data: {} };
          switch (current.status) {
            case OrderStatus.ROUTING:
              if (current.routingData) {
                payload.data = { message: 'Routing DEX quotes', raydiumQuote: current.routingData.raydiumQuote?.outputAmount, meteoraQuote: current.routingData.meteoraQuote?.outputAmount, bestPrice: current.routingData.bestPrice, priceImprovement: current.routingData.priceImprovement };
              }
              break;
            case OrderStatus.BUILDING:
              payload.data = { message: 'Building transaction', selectedDex: current.selectedDex };
              break;
            case OrderStatus.SUBMITTED:
              payload.data = { message: 'Awaiting confirmation', txHash: current.transactionSignature };
              break;
            case OrderStatus.CONFIRMED:
              payload.data = { message: 'Execution confirmed', txHash: current.transactionSignature, executedPrice: current.executionPrice, outputAmount: current.actualAmountOut, executionTimeMs: current.executedAt ? current.executedAt.getTime() - current.createdAt.getTime() : null };
              connection.send(JSON.stringify(payload));
              closeStream();
              return;
            case OrderStatus.FAILED:
              payload.data = { message: 'Execution failed', error: current.errorMessage, retries: current.retryCount };
              connection.send(JSON.stringify(payload));
              closeStream();
              return;
            case OrderStatus.CANCELLED:
              payload.data = { message: 'Order cancelled by user' };
              connection.send(JSON.stringify(payload));
              closeStream();
              return;
          }
          connection.send(JSON.stringify(payload));
        } catch (e) { logger.error('Streaming error', e); }
      }, 1000);
    }

    if (existingOrderId) {
      const existing = await orderService.getOrder(existingOrderId);
      if (!existing) { connection.send(JSON.stringify({ type: 'error', message: 'Order not found' })); connection.close(); return; }
      order = existing;
      connection.send(JSON.stringify({ type: 'connected', orderId: order.id, status: order.status }));
      await startStreaming(order);
    }

    connection.on('message', async (raw: string) => {
      if (order) return; // Already streaming existing order
      try {
        const parsed: any = JSON.parse(raw.toString());
        const orderRequest: OrderRequest = parsed;
        const errors = validateOrderRequest(orderRequest);
        if (errors.length) { connection.send(JSON.stringify({ type: 'error', errors })); connection.close(); return; }
        if (orderRequest.type !== OrderType.MARKET) { connection.send(JSON.stringify({ type: 'error', message: 'Only MARKET orders supported' })); connection.close(); return; }
        order = await orderService.createOrder(orderRequest);
        const job = await queueService.addOrderToQueue(order);
        if (!job) { await orderService.markOrderFailed(order.id, 'Queue enqueue failed'); connection.send(JSON.stringify({ type: 'order_failed', orderId: order.id, status: OrderStatus.FAILED })); connection.close(); return; }
        logger.info(`WS order created & queued orderId=${order.id} jobId=${job.id}`);
        connection.send(JSON.stringify({ type: 'order_created', orderId: order.id, status: order.status }));
        await startStreaming(order);
      } catch (e:any) {
        connection.send(JSON.stringify({ type: 'error', message: e.message }));
        connection.close();
      }
    });

    connection.on('close', () => { closeStream(); if (order) logger.info(`WS closed for orderId=${order.id}`); });
    connection.on('error', (err: Error) => { logger.error('WebSocket error', err); closeStream(); });
  });

  // Get order status
  fastify.get<{ Params: { orderId: string } }>('/api/orders/:orderId', async (request, reply) => {
    try {
      const { orderId } = request.params;
      const order = await orderService.getOrder(orderId);
      if (!order) return reply.code(404).send({ error: 'Order not found' });
      reply.send({ success: true, data: order });
    } catch (e) { reply.code(500).send({ error: 'Internal server error' }); }
  });

  // Failed orders analytics
  fastify.get('/api/orders/system/failures', async (_req, reply) => {
    const failed = orderService.getFailedOrders();
    reply.send({ success: true, count: failed.length, data: failed });
  });

  // Get all orders with filtering
  fastify.get<{ Querystring: { status?: OrderStatus; wallet?: string; limit?: number; offset?: number } }>('/api/orders', async (request, reply) => {
    try {
      const { status, wallet, limit = 50, offset = 0 } = request.query;
      let orders = await orderService.getAllOrders();
      if (status) orders = orders.filter(o => o.status === status);
      if (wallet) orders = orders.filter(o => o.walletAddress === wallet);
      const total = orders.length;
      orders = orders.slice(offset, offset + limit);
      reply.send({ success: true, data: { orders, pagination: { total, limit, offset, hasMore: offset + limit < total } } });
    } catch (e) {
      reply.code(500).send({ error: 'Internal server error' });
    }
  });

  // Cancel an order
  fastify.delete<{ Params: { orderId: string } }>('/api/orders/:orderId', async (request, reply) => {
    try {
      const { orderId } = request.params;
      const order = await orderService.cancelOrder(orderId);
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
    } catch (error) {
      logger.error('Error cancelling order:', error);
      reply.code(500).send({
        error: 'Internal server error'
      });
    }
  });

  // Get queue metrics and system status
  fastify.get('/api/orders/system/metrics', async (_req, reply) => {
    try {
      const [orderMetrics, queueStatus] = await Promise.all([
        orderService.getQueueMetrics(),
        queueService.getQueueStatus()
      ]);
      reply.send({ success: true, data: { orderMetrics, queueStatus, timestamp: new Date().toISOString() } });
    } catch (e) {
      reply.code(500).send({ error: 'Internal server error' });
    }
  });

  // Health check for order system
  fastify.get('/api/orders/health', async (_req, reply) => {
    try {
      const metrics = await orderService.getQueueMetrics();
      reply.send({
        status: 'healthy',
        uptime: process.uptime(),
        orders: {
          total: metrics.totalProcessed,
            processing: metrics.pending + metrics.routing + metrics.building + metrics.submitted,
            completed: metrics.confirmed,
            failed: metrics.failed
        },
        timestamp: new Date().toISOString()
      });
    } catch (e) {
      reply.code(503).send({ status: 'unhealthy', timestamp: new Date().toISOString() });
    }
  });
};