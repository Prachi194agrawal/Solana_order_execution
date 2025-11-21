import { orderService } from '../../src/services/order.service';
import { OrderType, OrderSide, OrderStatus } from '../../src/types/order.types';

describe('Order cancellation', () => {
  test('cancels pending order', async () => {
    const order = await orderService.createOrder({
      type: OrderType.MARKET,
      side: OrderSide.BUY,
      tokenIn: { mint: 'So111', symbol: 'SOL', decimals: 9 },
      tokenOut: { mint: 'EPjF', symbol: 'USDC', decimals: 6 },
      amountIn: '2',
      walletAddress: 'wallet'
    });
    const cancelled = await orderService.cancelOrder(order.id);
    expect(cancelled?.status).toBe(OrderStatus.CANCELLED);
  });
});