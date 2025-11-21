import { orderService } from '../../src/services/order.service';
import { OrderType, OrderSide, OrderStatus } from '../../src/types/order.types';

jest.mock('bullmq', () => ({ Queue: jest.fn(), Worker: jest.fn() }));
jest.mock('../../src/services/queue.service', () => ({
  queueService: {
    addOrderToQueue: jest.fn().mockResolvedValue({ id: 'job-123' }),
    getQueueStatus: jest.fn().mockResolvedValue({ active: 0 })
  }
}));

describe('Order Execution Integration', () => {
  it('creates and queues a market order (mocked queue)', async () => {
    const order = await orderService.createOrder({
      type: OrderType.MARKET,
      side: OrderSide.BUY,
      tokenIn: { mint: 'So111', symbol: 'SOL', decimals: 9 },
      tokenOut: { mint: 'EPjF', symbol: 'USDC', decimals: 6 },
      amountIn: '1.0',
      walletAddress: 'demo-wallet',
      slippage: 0.005
    });
    expect(order.status).toBe(OrderStatus.PENDING);
  });
});
