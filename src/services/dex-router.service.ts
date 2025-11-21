import { logger } from '../utils/logger';
import { DEXProvider, DexQuote, ExecutionOrder, OrderExecutionResult } from '../types/order.types';
import { sleep, generateTransactionSignature } from '../utils/helpers';

export class DexRouterService {
  private connection: any; // Avoid importing Connection in mock mode
  
  // Mock base prices for different token pairs (for simulation)
  private mockPrices: Record<string, number> = {
    'SOL/USDC': 180.50,
    'SOL/USDT': 180.45,
    'USDC/SOL': 0.00554,
    'USDT/SOL': 0.00555,
    'RAY/USDC': 2.45,
    'ORCA/USDC': 4.32
  };

  constructor(connection?: any) {
    const mockMode = process.env.MOCK_MODE === 'true';
    if (!mockMode) {
      // Lazy require to keep tests light when mocking
      const { Connection } = require('@solana/web3.js');
      this.connection = connection || new Connection(process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com');
    } else {
      this.connection = null;
    }
  }

  /**
   * Main method to get quotes from both Raydium and Meteora and find the best route
   */
  async getBestRoute(
    tokenInSymbol: string,
    tokenOutSymbol: string,
    amountIn: string
  ): Promise<{
    raydiumQuote: DexQuote | null;
    meteoraQuote: DexQuote | null;
    bestQuote: DexQuote;
    priceImprovement: number;
  } | null> {
    try {
      logger.info(`🔍 DEX Routing: ${tokenInSymbol} -> ${tokenOutSymbol}, amount: ${amountIn}`);
      
      // Get quotes from both DEXs in parallel
      const [raydiumQuote, meteoraQuote] = await Promise.all([
        this.getRaydiumQuote(tokenInSymbol, tokenOutSymbol, parseFloat(amountIn)),
        this.getMeteorQuote(tokenInSymbol, tokenOutSymbol, parseFloat(amountIn))
      ]);

      if (!raydiumQuote && !meteoraQuote) {
        logger.error('❌ No quotes available from any DEX');
        return null;
      }

      // Select the best quote based on output amount
      const bestQuote = this.selectBestQuote(raydiumQuote, meteoraQuote);
      const worstQuote = bestQuote === raydiumQuote ? meteoraQuote : raydiumQuote;
      
      // Calculate price improvement
      const priceImprovement = worstQuote ? 
        ((parseFloat(bestQuote.outputAmount) - parseFloat(worstQuote.outputAmount)) / parseFloat(worstQuote.outputAmount) * 100) : 0;

      logger.info(`📊 Best route: ${bestQuote.dex.toUpperCase()} - Output: ${bestQuote.outputAmount} ${tokenOutSymbol} (${priceImprovement.toFixed(2)}% improvement)`);

      return {
        raydiumQuote,
        meteoraQuote,
        bestQuote,
        priceImprovement
      };
    } catch (error) {
      logger.error('Error getting best route:', error);
      return null;
    }
  }

  /**
   * Mock implementation of Raydium quote fetching
   */
  async getRaydiumQuote(tokenIn: string, tokenOut: string, amount: number): Promise<DexQuote | null> {
    try {
      // Simulate network delay (realistic DEX response time)
      await sleep(150 + Math.random() * 100);
      
      const pair = `${tokenIn}/${tokenOut}`;
      const basePrice = this.mockPrices[pair] || Math.random() * 100;
      
      // Raydium typically has slightly higher liquidity but higher fees
      const raydiumPriceMultiplier = 0.995 + Math.random() * 0.008; // 99.5% to 100.3%
      const outputAmount = (amount * basePrice * raydiumPriceMultiplier).toFixed(6);
      const priceImpact = Math.min(amount / 100000 * Math.random() * 2, 5); // Max 5% impact
      
      const quote: DexQuote = {
        dex: DEXProvider.RAYDIUM,
        inputAmount: amount.toString(),
        outputAmount,
        price: basePrice * raydiumPriceMultiplier,
        priceImpact,
        fee: 0.0025, // 0.25% fee
        estimatedGas: 5000 + Math.floor(Math.random() * 2000),
        route: [tokenIn, tokenOut]
      };

      logger.debug(`💧 Raydium Quote: ${outputAmount} ${tokenOut} (Impact: ${priceImpact.toFixed(3)}%)`);
      return quote;
    } catch (error) {
      logger.error('Error getting Raydium quote:', error);
      return null;
    }
  }

  /**
   * Mock implementation of Meteora quote fetching
   */
  async getMeteorQuote(tokenIn: string, tokenOut: string, amount: number): Promise<DexQuote | null> {
    try {
      // Simulate network delay
      await sleep(120 + Math.random() * 80);
      
      const pair = `${tokenIn}/${tokenOut}`;
      const basePrice = this.mockPrices[pair] || Math.random() * 100;
      
      // Meteora often has better prices but variable liquidity
      const meteoraPriceMultiplier = 0.993 + Math.random() * 0.012; // 99.3% to 100.5%
      const outputAmount = (amount * basePrice * meteoraPriceMultiplier).toFixed(6);
      const priceImpact = Math.min(amount / 80000 * Math.random() * 2.5, 6); // Slightly higher impact potential
      
      const quote: DexQuote = {
        dex: DEXProvider.METEORA,
        inputAmount: amount.toString(),
        outputAmount,
        price: basePrice * meteoraPriceMultiplier,
        priceImpact,
        fee: 0.002, // 0.20% fee (lower than Raydium)
        estimatedGas: 4500 + Math.floor(Math.random() * 1500),
        route: [tokenIn, tokenOut]
      };

      logger.debug(`☄️  Meteora Quote: ${outputAmount} ${tokenOut} (Impact: ${priceImpact.toFixed(3)}%)`);
      return quote;
    } catch (error) {
      logger.error('Error getting Meteora quote:', error);
      return null;
    }
  }

  /**
   * Execute swap on the selected DEX
   */
  async executeSwap(
    dex: DEXProvider,
    order: ExecutionOrder,
    quote: DexQuote
  ): Promise<OrderExecutionResult> {
    try {
      logger.info(`🔄 Executing ${dex.toUpperCase()} swap for order ${order.id}`);

      // Handle wrapped SOL placeholder (for real implementation this would create WSOL account)
      if (order.tokenIn.symbol === 'SOL' && order.tokenOut.symbol !== 'SOL') {
        logger.debug('🔁 (Mock) Wrapping SOL for swap');
      }

      // Simulate realistic swap execution time
      const baseExecutionTime = dex === DEXProvider.RAYDIUM ? 2000 : 1800;
      const executionTime = baseExecutionTime + Math.random() * 1500;
      await sleep(executionTime);

      // Simulate occasional failures (5% failure rate for realism)
      const successRate = 0.95;
      if (Math.random() > successRate) {
        const errorMessages = [
          'Insufficient liquidity',
          'Slippage tolerance exceeded',
          'Transaction timeout',
          'Network congestion'
        ];
        const error = errorMessages[Math.floor(Math.random() * errorMessages.length)];
        logger.error(`❌ Swap failed: ${error}`);
        return { success: false, orderId: order.id, error };
      }

      const slippageTolerance = (order.slippage || 0.5) / 100; // percent to fraction
      const slippageFactor = 1 - Math.random() * slippageTolerance;
      const expectedOut = parseFloat(quote.outputAmount);
      const actualOutputAmount = expectedOut * slippageFactor;

      // Enforce min acceptable output based on slippage tolerance
      const minAcceptable = expectedOut * (1 - slippageTolerance);
      if (actualOutputAmount < minAcceptable) {
        logger.error(`❌ Slippage exceeded: got ${actualOutputAmount.toFixed(6)} < min ${minAcceptable.toFixed(6)}`);
        return { success: false, orderId: order.id, error: 'Slippage tolerance exceeded' };
      }

      const txHash = generateTransactionSignature();
      logger.info(`✅ Swap executed successfully: ${txHash}`);
      logger.info(`📈 Output: ${actualOutputAmount.toFixed(6)} ${order.tokenOut.symbol}`);

      return {
        success: true,
        orderId: order.id,
        txHash,
        executedPrice: quote.price,
        outputAmount: actualOutputAmount,
        gasUsed: quote.estimatedGas
      };
    } catch (error) {
      logger.error('Error executing swap:', error);
      return { success: false, orderId: order.id, error: error instanceof Error ? error.message : 'Unknown execution error' };
    }
  }

  /**
   * Select the best quote based on output amount and other factors
   */
  private selectBestQuote(raydium: DexQuote | null, meteora: DexQuote | null): DexQuote {
    if (!raydium && !meteora) {
      throw new Error('No quotes available');
    }
    if (!raydium) return meteora!;
    if (!meteora) return raydium;
    
    // Compare output amounts (primary factor)
    const raydiumOutput = parseFloat(raydium.outputAmount);
    const meteoraOutput = parseFloat(meteora.outputAmount);
    
    // If outputs are very close (< 0.1% difference), consider fees and gas
    if (Math.abs(raydiumOutput - meteoraOutput) / Math.max(raydiumOutput, meteoraOutput) < 0.001) {
      const raydiumTotal = raydiumOutput - (raydium.fee * raydiumOutput) - (raydium.estimatedGas || 0) * 0.000001;
      const meteoraTotal = meteoraOutput - (meteora.fee * meteoraOutput) - (meteora.estimatedGas || 0) * 0.000001;
      return raydiumTotal > meteoraTotal ? raydium : meteora;
    }
    
    // Otherwise, choose the one with better output
    return raydiumOutput > meteoraOutput ? raydium : meteora;
  }

  /**
   * Get current market data for a token pair
   */
  async getMarketData(tokenIn: string, tokenOut: string) {
    const pair = `${tokenIn}/${tokenOut}`;
    return {
      basePrice: this.mockPrices[pair] || Math.random() * 100,
      volume24h: Math.random() * 1000000,
      liquidity: Math.random() * 10000000,
      priceChange24h: (Math.random() - 0.5) * 20 // -10% to +10%
    };
  }
}
