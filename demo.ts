// Simple demonstration script to test our order execution engine
import { DexRouterService } from './src/services/dex-router.service';
import { OrderService } from './src/services/order.service';
import { OrderType, OrderSide } from './src/types/order.types';

async function demonstrateOrderExecution() {
  console.log('🚀 Testing Solana Order Execution Engine...\n');
  
  try {
    // Test DEX Router
    console.log('1. Testing DEX Router Service');
    const dexRouter = new DexRouterService();
    const route = await dexRouter.getBestRoute('SOL', 'USDC', '100');
    
    if (route) {
      console.log(`✅ Best route found`);
      console.log(`✅ Output: ${route.bestQuote.outputAmount} USDC`);
      console.log(`✅ Price Impact: ${(route.bestQuote.priceImpact * 100).toFixed(2)}%\n`);
    }
    
    // Test Order Service
    console.log('2. Testing Order Service');
    const orderService = new OrderService();
    const order = await orderService.createOrder({
      type: OrderType.MARKET,
      side: OrderSide.BUY,
      tokenIn: {
        mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        symbol: 'USDC',
        decimals: 6
      },
      tokenOut: {
        mint: 'So11111111111111111111111111111111111111112',
        symbol: 'SOL',
        decimals: 9
      },
      amountIn: '1000',
      walletAddress: '7rQ1QFNosMkUCuh7Z7fPbTHvh73b68sQYdirycEzJVuw',
      slippage: 0.005
    });
    
    console.log(`✅ Order created: ${order.id}`);
    console.log(`✅ Status: ${order.status}`);
    console.log(`✅ Type: ${order.type}\n`);
    
    console.log('🎉 Order Execution Engine is working correctly!');
    
  } catch (error) {
    console.error('❌ Error during demonstration:', error);
  }
}

// Run the demonstration
demonstrateOrderExecution();
