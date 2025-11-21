import { Connection } from '@solana/web3.js';
import { DEXProvider, DexQuote, ExecutionOrder, OrderExecutionResult } from '../types/order.types';
export declare class DexRouterService {
    private connection;
    private mockPrices;
    constructor(connection?: Connection);
    getBestRoute(tokenInSymbol: string, tokenOutSymbol: string, amountIn: string): Promise<{
        raydiumQuote: DexQuote | null;
        meteoraQuote: DexQuote | null;
        bestQuote: DexQuote;
        priceImprovement: number;
    } | null>;
    getRaydiumQuote(tokenIn: string, tokenOut: string, amount: number): Promise<DexQuote | null>;
    getMeteorQuote(tokenIn: string, tokenOut: string, amount: number): Promise<DexQuote | null>;
    executeSwap(dex: DEXProvider, order: ExecutionOrder, quote: DexQuote): Promise<OrderExecutionResult>;
    private selectBestQuote;
    getMarketData(tokenIn: string, tokenOut: string): Promise<{
        basePrice: number;
        volume24h: number;
        liquidity: number;
        priceChange24h: number;
    }>;
}
