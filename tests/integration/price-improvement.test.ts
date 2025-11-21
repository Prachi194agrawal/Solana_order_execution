import { DexRouterService } from '../../src/services/dex-router.service';

jest.mock('@solana/web3.js', () => ({ Connection: jest.fn() }));

describe('Price improvement calculation', () => {
  test('best route includes priceImprovement field', async () => {
    const router = new DexRouterService();
    const res = await router.getBestRoute('SOL','USDC','1');
    expect(res).toBeTruthy();
    if (res) {
      expect(typeof res.priceImprovement).toBe('number');
    }
  });
});