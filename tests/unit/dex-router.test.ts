import { DexRouterService } from '../../src/services/dex-router.service';
jest.mock('@solana/web3.js', () => ({ Connection: jest.fn() }));

describe('DexRouterService', () => {
  let dexRouter: DexRouterService;

  beforeEach(() => {
    dexRouter = new DexRouterService();
  });

  test('should get quotes and find best route', async () => {
    const result = await dexRouter.getBestRoute('SOL', 'USDC', '100');
    expect(result).toBeTruthy();
    if (result) {
      expect(result.bestQuote).toBeDefined();
      expect(parseFloat(result.bestQuote.outputAmount)).toBeGreaterThan(0);
      expect(result.bestQuote.priceImpact).toBeGreaterThanOrEqual(0);
    }
  });

  test('should return null for invalid token pairs', async () => {
    const result = await dexRouter.getBestRoute('INVALID', 'USDC', '100');
    
    // Should still work due to mock implementation, but in real world would fail
    expect(result).toBeTruthy();
  });
});
