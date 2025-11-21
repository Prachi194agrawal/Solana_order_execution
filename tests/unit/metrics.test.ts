import { orderService } from '../../src/services/order.service';
import { OrderType, OrderSide, OrderStatus } from '../../src/types/order.types';

describe('Metrics aggregation', () => {
  test('metrics reflect confirmed and failed orders', async () => {
    const o1 = await orderService.createOrder({ type: OrderType.MARKET, side: OrderSide.BUY, tokenIn: { mint: 'So111', symbol: 'SOL', decimals: 9 }, tokenOut: { mint: 'EPjF', symbol: 'USDC', decimals: 6 }, amountIn: '1', walletAddress: 'w1' });
    await orderService.updateOrderStatus(o1.id, OrderStatus.CONFIRMED, { executedAt: new Date() });
    const o2 = await orderService.createOrder({ type: OrderType.MARKET, side: OrderSide.BUY, tokenIn: { mint: 'So111', symbol: 'SOL', decimals: 9 }, tokenOut: { mint: 'EPjF', symbol: 'USDC', decimals: 6 }, amountIn: '1', walletAddress: 'w2' });
    await orderService.markOrderFailed(o2.id, 'error');
    const metrics = await orderService.getQueueMetrics();
    expect(metrics.confirmed).toBeGreaterThanOrEqual(1);
    expect(metrics.failed).toBeGreaterThanOrEqual(1);
  });
});