import { ExecutionOrder, OrderRequest, OrderStatus, DEXProvider, DexQuote } from '../types/order.types';
import { logger } from '../utils/logger';
import { v4 as uuidv4 } from 'uuid';

export class OrderService {
  private orders = new Map<string, ExecutionOrder>();

  async createOrder(orderRequest: OrderRequest): Promise<ExecutionOrder> {
    const order: ExecutionOrder = {
      ...orderRequest,
      id: uuidv4(),
      status: OrderStatus.PENDING,
      createdAt: new Date(),
      updatedAt: new Date(),
      retryCount: 0
    };

    this.orders.set(order.id, order);
    
    logger.info(`📝 Order created: ${order.id}`, { 
      orderId: order.id,
      type: order.type,
      side: order.side,
      tokenIn: order.tokenIn.symbol,
      tokenOut: order.tokenOut.symbol,
      amountIn: order.amountIn
    });

    return order;
  }

  async getOrder(orderId: string): Promise<ExecutionOrder | null> {
    return this.orders.get(orderId) || null;
  }

  async getAllOrders(): Promise<ExecutionOrder[]> {
    return Array.from(this.orders.values());
  }

  async updateOrderStatus(
    orderId: string, 
    status: OrderStatus, 
    additionalData?: Partial<ExecutionOrder>
  ): Promise<ExecutionOrder | null> {
    const order = this.orders.get(orderId);
    if (!order) {
      logger.warn(`Attempted to update non-existent order: ${orderId}`);
      return null;
    }

    const updatedOrder: ExecutionOrder = {
      ...order,
      status,
      updatedAt: new Date(),
      ...additionalData
    };

    if (status === OrderStatus.CONFIRMED) {
      updatedOrder.executedAt = new Date();
    }

    this.orders.set(orderId, updatedOrder);

    logger.info(`🔄 Order status updated: ${orderId} -> ${status}`, {
      orderId,
      status,
      ...(additionalData && Object.keys(additionalData).length > 0 ? { data: additionalData } : {})
    });

    return updatedOrder;
  }

  async setRoutingData(
    orderId: string,
    routingData: {
      raydiumQuote?: DexQuote;
      meteoraQuote?: DexQuote;
      bestPrice: number;
      priceImprovement?: number;
    }
  ): Promise<ExecutionOrder | null> {
    const order = this.orders.get(orderId);
    if (!order) {
      return null;
    }

    const updatedOrder: ExecutionOrder = {
      ...order,
      routingData,
      updatedAt: new Date()
    };

    this.orders.set(orderId, updatedOrder);
    return updatedOrder;
  }

  async setSelectedDex(orderId: string, dex: DEXProvider): Promise<ExecutionOrder | null> {
    const order = this.orders.get(orderId);
    if (!order) {
      return null;
    }

    const updatedOrder: ExecutionOrder = {
      ...order,
      selectedDex: dex,
      updatedAt: new Date()
    };

    this.orders.set(orderId, updatedOrder);
    return updatedOrder;
  }

  async incrementRetryCount(orderId: string): Promise<number> {
    const order = this.orders.get(orderId);
    if (!order) {
      return 0;
    }

    const retryCount = (order.retryCount || 0) + 1;
    const updatedOrder: ExecutionOrder = {
      ...order,
      retryCount,
      updatedAt: new Date()
    };

    this.orders.set(orderId, updatedOrder);
    return retryCount;
  }

  async markOrderFailed(orderId: string, error: string): Promise<ExecutionOrder | null> {
    return this.updateOrderStatus(orderId, OrderStatus.FAILED, {
      errorMessage: error
    });
  }

  async markOrderSuccess(
    orderId: string,
    result: {
      txHash: string;
      executedPrice: number;
      outputAmount: number;
      gasUsed?: number;
    }
  ): Promise<ExecutionOrder | null> {
    return this.updateOrderStatus(orderId, OrderStatus.CONFIRMED, {
      transactionSignature: result.txHash,
      executionPrice: result.executedPrice.toString(),
      actualAmountOut: result.outputAmount.toString(),
      executedAt: new Date()
    });
  }

  async cancelOrder(orderId: string): Promise<ExecutionOrder | null> {
    const order = this.orders.get(orderId);
    if (!order) {
      logger.warn(`Attempted to cancel non-existent order: ${orderId}`);
      return null;
    }

    if (order.status === OrderStatus.CONFIRMED) {
      logger.warn(`Cannot cancel already executed order: ${orderId}`);
      return null;
    }

    const cancelledOrder: ExecutionOrder = {
      ...order,
      status: OrderStatus.CANCELLED,
      updatedAt: new Date()
    };

    this.orders.set(orderId, cancelledOrder);

    logger.info(`🚫 Order cancelled: ${orderId}`);

    return cancelledOrder;
  }

  async getOrdersByStatus(status: OrderStatus): Promise<ExecutionOrder[]> {
    return Array.from(this.orders.values()).filter(order => order.status === status);
  }

  async getOrdersByWallet(walletAddress: string): Promise<ExecutionOrder[]> {
    return Array.from(this.orders.values()).filter(order => order.walletAddress === walletAddress);
  }

  async getQueueMetrics() {
    const orders = Array.from(this.orders.values());
    
    const metrics = {
      pending: orders.filter(o => o.status === OrderStatus.PENDING).length,
      routing: orders.filter(o => o.status === OrderStatus.ROUTING).length,
      building: orders.filter(o => o.status === OrderStatus.BUILDING).length,
      submitted: orders.filter(o => o.status === OrderStatus.SUBMITTED).length,
      confirmed: orders.filter(o => o.status === OrderStatus.CONFIRMED).length,
      failed: orders.filter(o => o.status === OrderStatus.FAILED).length,
      cancelled: orders.filter(o => o.status === OrderStatus.CANCELLED).length,
      totalProcessed: orders.length,
      averageExecutionTime: 0
    };

    // Calculate average execution time for completed orders
    const completedOrders = orders.filter(o => o.status === OrderStatus.CONFIRMED && o.executedAt);
    if (completedOrders.length > 0) {
      const totalTime = completedOrders.reduce((sum, order) => {
        const executionTime = order.executedAt!.getTime() - order.createdAt.getTime();
        return sum + executionTime;
      }, 0);
      metrics.averageExecutionTime = totalTime / completedOrders.length;
    }

    return metrics;
  }
}

export const orderService = new OrderService();
