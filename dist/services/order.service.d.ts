import { ExecutionOrder, OrderRequest, OrderStatus, DEXProvider, DexQuote } from '../types/order.types';
export declare class OrderService {
    private orders;
    createOrder(orderRequest: OrderRequest): Promise<ExecutionOrder>;
    getOrder(orderId: string): Promise<ExecutionOrder | null>;
    getAllOrders(): Promise<ExecutionOrder[]>;
    updateOrderStatus(orderId: string, status: OrderStatus, additionalData?: Partial<ExecutionOrder>): Promise<ExecutionOrder | null>;
    setRoutingData(orderId: string, routingData: {
        raydiumQuote?: DexQuote;
        meteoraQuote?: DexQuote;
        bestPrice: number;
        priceImprovement?: number;
    }): Promise<ExecutionOrder | null>;
    setSelectedDex(orderId: string, dex: DEXProvider): Promise<ExecutionOrder | null>;
    incrementRetryCount(orderId: string): Promise<number>;
    markOrderFailed(orderId: string, error: string): Promise<ExecutionOrder | null>;
    markOrderSuccess(orderId: string, result: {
        txHash: string;
        executedPrice: number;
        outputAmount: number;
        gasUsed?: number;
    }): Promise<ExecutionOrder | null>;
    cancelOrder(orderId: string): Promise<ExecutionOrder | null>;
    getOrdersByStatus(status: OrderStatus): Promise<ExecutionOrder[]>;
    getOrdersByWallet(walletAddress: string): Promise<ExecutionOrder[]>;
    getQueueMetrics(): Promise<{
        pending: number;
        routing: number;
        building: number;
        submitted: number;
        confirmed: number;
        failed: number;
        cancelled: number;
        totalProcessed: number;
        averageExecutionTime: number;
    }>;
}
export declare const orderService: OrderService;
