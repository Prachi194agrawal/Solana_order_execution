"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DexRouterService = void 0;
const web3_js_1 = require("@solana/web3.js");
const order_types_1 = require("../types/order.types");
const logger_1 = require("../utils/logger");
const helpers_1 = require("../utils/helpers");
class DexRouterService {
    connection;
    mockPrices = {
        'SOL/USDC': 180.50,
        'SOL/USDT': 180.45,
        'USDC/SOL': 0.00554,
        'USDT/SOL': 0.00555,
        'RAY/USDC': 2.45,
        'ORCA/USDC': 4.32
    };
    constructor(connection) {
        this.connection = connection || new web3_js_1.Connection(process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com');
    }
    async getBestRoute(tokenInSymbol, tokenOutSymbol, amountIn) {
        try {
            logger_1.logger.info(`🔍 DEX Routing: ${tokenInSymbol} -> ${tokenOutSymbol}, amount: ${amountIn}`);
            const [raydiumQuote, meteoraQuote] = await Promise.all([
                this.getRaydiumQuote(tokenInSymbol, tokenOutSymbol, parseFloat(amountIn)),
                this.getMeteorQuote(tokenInSymbol, tokenOutSymbol, parseFloat(amountIn))
            ]);
            if (!raydiumQuote && !meteoraQuote) {
                logger_1.logger.error('❌ No quotes available from any DEX');
                return null;
            }
            const bestQuote = this.selectBestQuote(raydiumQuote, meteoraQuote);
            const worstQuote = bestQuote === raydiumQuote ? meteoraQuote : raydiumQuote;
            const priceImprovement = worstQuote ?
                ((parseFloat(bestQuote.outputAmount) - parseFloat(worstQuote.outputAmount)) / parseFloat(worstQuote.outputAmount) * 100) : 0;
            logger_1.logger.info(`📊 Best route: ${bestQuote.dex.toUpperCase()} - Output: ${bestQuote.outputAmount} ${tokenOutSymbol} (${priceImprovement.toFixed(2)}% improvement)`);
            return {
                raydiumQuote,
                meteoraQuote,
                bestQuote,
                priceImprovement
            };
        }
        catch (error) {
            logger_1.logger.error('Error getting best route:', error);
            return null;
        }
    }
    async getRaydiumQuote(tokenIn, tokenOut, amount) {
        try {
            await (0, helpers_1.sleep)(150 + Math.random() * 100);
            const pair = `${tokenIn}/${tokenOut}`;
            const basePrice = this.mockPrices[pair] || Math.random() * 100;
            const raydiumPriceMultiplier = 0.995 + Math.random() * 0.008;
            const outputAmount = (amount * basePrice * raydiumPriceMultiplier).toFixed(6);
            const priceImpact = Math.min(amount / 100000 * Math.random() * 2, 5);
            const quote = {
                dex: order_types_1.DEXProvider.RAYDIUM,
                inputAmount: amount.toString(),
                outputAmount,
                price: basePrice * raydiumPriceMultiplier,
                priceImpact,
                fee: 0.0025,
                estimatedGas: 5000 + Math.floor(Math.random() * 2000),
                route: [tokenIn, tokenOut]
            };
            logger_1.logger.debug(`💧 Raydium Quote: ${outputAmount} ${tokenOut} (Impact: ${priceImpact.toFixed(3)}%)`);
            return quote;
        }
        catch (error) {
            logger_1.logger.error('Error getting Raydium quote:', error);
            return null;
        }
    }
    async getMeteorQuote(tokenIn, tokenOut, amount) {
        try {
            await (0, helpers_1.sleep)(120 + Math.random() * 80);
            const pair = `${tokenIn}/${tokenOut}`;
            const basePrice = this.mockPrices[pair] || Math.random() * 100;
            const meteoraPriceMultiplier = 0.993 + Math.random() * 0.012;
            const outputAmount = (amount * basePrice * meteoraPriceMultiplier).toFixed(6);
            const priceImpact = Math.min(amount / 80000 * Math.random() * 2.5, 6);
            const quote = {
                dex: order_types_1.DEXProvider.METEORA,
                inputAmount: amount.toString(),
                outputAmount,
                price: basePrice * meteoraPriceMultiplier,
                priceImpact,
                fee: 0.002,
                estimatedGas: 4500 + Math.floor(Math.random() * 1500),
                route: [tokenIn, tokenOut]
            };
            logger_1.logger.debug(`☄️  Meteora Quote: ${outputAmount} ${tokenOut} (Impact: ${priceImpact.toFixed(3)}%)`);
            return quote;
        }
        catch (error) {
            logger_1.logger.error('Error getting Meteora quote:', error);
            return null;
        }
    }
    async executeSwap(dex, order, quote) {
        try {
            logger_1.logger.info(`🔄 Executing ${dex.toUpperCase()} swap for order ${order.id}`);
            const baseExecutionTime = dex === order_types_1.DEXProvider.RAYDIUM ? 2000 : 1800;
            const executionTime = baseExecutionTime + Math.random() * 1500;
            await (0, helpers_1.sleep)(executionTime);
            const successRate = 0.95;
            if (Math.random() > successRate) {
                const errorMessages = [
                    'Insufficient liquidity',
                    'Slippage tolerance exceeded',
                    'Transaction timeout',
                    'Network congestion'
                ];
                const error = errorMessages[Math.floor(Math.random() * errorMessages.length)];
                logger_1.logger.error(`❌ Swap failed: ${error}`);
                return {
                    success: false,
                    orderId: order.id,
                    error
                };
            }
            const slippageFactor = 1 - (Math.random() * (order.slippage || 1) / 100);
            const actualOutputAmount = parseFloat(quote.outputAmount) * slippageFactor;
            const txHash = (0, helpers_1.generateTransactionSignature)();
            logger_1.logger.info(`✅ Swap executed successfully: ${txHash}`);
            logger_1.logger.info(`📈 Output: ${actualOutputAmount.toFixed(6)} ${order.tokenOut.symbol}`);
            return {
                success: true,
                orderId: order.id,
                txHash,
                executedPrice: quote.price,
                outputAmount: actualOutputAmount,
                gasUsed: quote.estimatedGas
            };
        }
        catch (error) {
            logger_1.logger.error('Error executing swap:', error);
            return {
                success: false,
                orderId: order.id,
                error: error instanceof Error ? error.message : 'Unknown execution error'
            };
        }
    }
    selectBestQuote(raydium, meteora) {
        if (!raydium && !meteora) {
            throw new Error('No quotes available');
        }
        if (!raydium)
            return meteora;
        if (!meteora)
            return raydium;
        const raydiumOutput = parseFloat(raydium.outputAmount);
        const meteoraOutput = parseFloat(meteora.outputAmount);
        if (Math.abs(raydiumOutput - meteoraOutput) / Math.max(raydiumOutput, meteoraOutput) < 0.001) {
            const raydiumTotal = raydiumOutput - (raydium.fee * raydiumOutput) - (raydium.estimatedGas || 0) * 0.000001;
            const meteoraTotal = meteoraOutput - (meteora.fee * meteoraOutput) - (meteora.estimatedGas || 0) * 0.000001;
            return raydiumTotal > meteoraTotal ? raydium : meteora;
        }
        return raydiumOutput > meteoraOutput ? raydium : meteora;
    }
    async getMarketData(tokenIn, tokenOut) {
        const pair = `${tokenIn}/${tokenOut}`;
        return {
            basePrice: this.mockPrices[pair] || Math.random() * 100,
            volume24h: Math.random() * 1000000,
            liquidity: Math.random() * 10000000,
            priceChange24h: (Math.random() - 0.5) * 20
        };
    }
}
exports.DexRouterService = DexRouterService;
//# sourceMappingURL=dex-router.service.js.map