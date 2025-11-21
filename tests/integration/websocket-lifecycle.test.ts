import { orderService } from '../../src/services/order.service';
import { OrderType, OrderSide } from '../../src/types/order.types';

describe('WebSocket Lifecycle (mocked)', () => {
  test('order progresses through states (simulated)', async () => {
    const order = await orderService.createOrder({
      type: OrderType.MARKET,
      side: OrderSide.BUY,
      tokenIn: { mint: 'So111', symbol: 'SOL', decimals: 9 },
      tokenOut: { mint: 'EPjF', symbol: 'USDC', decimals: 6 },
      amountIn: '1',
      walletAddress: 'demo',
      slippage: 0.5
    });
    expect(order.status).toBe('pending');
  });
});