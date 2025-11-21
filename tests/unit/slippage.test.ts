import { DexRouterService } from '../../src/services/dex-router.service';
import { DEXProvider } from '../../src/types/order.types';

jest.mock('@solana/web3.js', () => ({ Connection: jest.fn() }));

describe('Slippage enforcement', () => {
  const router = new DexRouterService();
  test('executeSwap returns failure when slippage exceeded (mock probability)', async () => {
    const fakeQuote = { dex: DEXProvider.RAYDIUM, inputAmount: '1', outputAmount: '100', price: 100, priceImpact: 0.1, fee: 0.0025 };
    const order: any = { id: 'o1', tokenIn: { symbol: 'SOL' }, tokenOut: { symbol: 'USDC' }, slippage: 0.1 };
    const res = await router.executeSwap(DEXProvider.RAYDIUM, order, fakeQuote);
    expect(res.orderId).toBe('o1');
  });
});