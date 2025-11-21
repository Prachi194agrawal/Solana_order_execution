export enum OrderType {
  MARKET = 'market',
  LIMIT = 'limit',
  SNIPER = 'sniper'
}

export enum OrderSide {
  BUY = 'buy',
  SELL = 'sell'
}

export enum OrderStatus {
  PENDING = 'pending',
  ROUTING = 'routing', 
  BUILDING = 'building',
  SUBMITTED = 'submitted',
  CONFIRMED = 'confirmed',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

export enum DEXProvider {
  RAYDIUM = 'raydium',
  METEORA = 'meteora'
}

export interface Token {
  mint: string;
  symbol: string;
  decimals: number;
}

export interface OrderRequest {
  type: OrderType;
  side: OrderSide;
  tokenIn: Token;
  tokenOut: Token;
  amountIn: string; // Using string to avoid precision issues
  minAmountOut?: string; // For slippage protection
  limitPrice?: string; // For limit orders
  walletAddress: string;
  slippage?: number; // Percentage (e.g., 0.5 for 0.5%)
  maxPriorityFeeInSol?: number; // For faster execution
}

export interface ExecutionOrder extends OrderRequest {
  id: string;
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
  selectedDex?: DEXProvider;
  routingData?: {
    raydiumQuote?: DexQuote;
    meteoraQuote?: DexQuote;
    bestPrice: number;
    priceImprovement?: number;
  };
  executedAt?: Date;
  transactionSignature?: string;
  actualAmountOut?: string;
  executionPrice?: string;
  fees?: {
    network: string;
    dex: string;
  };
  errorMessage?: string;
  retryCount?: number;
  estimatedExecutionTime?: number;
}

export interface DexQuote {
  dex: DEXProvider;
  inputAmount: string;
  outputAmount: string;
  price: number;
  priceImpact: number;
  fee: number;
  estimatedGas?: number;
  route?: string[];
}

export interface OrderExecutionResult {
  success: boolean;
  orderId: string;
  txHash?: string;
  executedPrice?: number;
  outputAmount?: number;
  gasUsed?: number;
  error?: string;
}

export interface QueueMetrics {
  pending: number;
  routing: number;
  building: number;
  submitted: number;
  processing: number;
  completed: number;
  failed: number;
  totalProcessed: number;
  averageExecutionTime: number;
}