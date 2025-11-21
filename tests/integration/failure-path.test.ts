import { orderService } from '../../src/services/order.service';
import { OrderType, OrderSide, OrderStatus } from '../../src/types/order.types';

describe('Failure path', () => {
  test('markOrderFailed sets FAILED status', async () => {
    const order = await orderService.createOrder({ type: OrderType.MARKET, side: OrderSide.BUY, tokenIn: { mint: 'So111', symbol: 'SOL', decimals: 9 }, tokenOut: { mint: 'EPjF', symbol: 'USDC', decimals: 6 }, amountIn: '1', walletAddress: 'wf' });
    await orderService.markOrderFailed(order.id, 'simulated');
    const updated = await orderService.getOrder(order.id);
    expect(updated?.status).toBe(OrderStatus.FAILED);
    expect(updated?.errorMessage).toBe('simulated');
  });
});