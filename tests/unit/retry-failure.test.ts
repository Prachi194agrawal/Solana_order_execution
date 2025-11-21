import { orderService } from '../../src/services/order.service';
import { OrderStatus, OrderType, OrderSide } from '../../src/types/order.types';

describe('Retry exhaustion', () => {
  test('incrementRetryCount stops after 3 attempts', async () => {
    const order = await orderService.createOrder({
      type: OrderType.MARKET,
      side: OrderSide.BUY,
      tokenIn: { mint: 'So111', symbol: 'SOL', decimals: 9 },
      tokenOut: { mint: 'EPjF', symbol: 'USDC', decimals: 6 },
      amountIn: '1',
      walletAddress: 'wallet'
    });
    for (let i=0;i<3;i++) await orderService.incrementRetryCount(order.id);
    const updated = await orderService.getOrder(order.id);
    expect(updated?.retryCount).toBe(3);
  });
});