import { PublicKey } from '@solana/web3.js';
import { logger } from './logger';

/**
 * Validate if a string is a valid Solana public key
 */
export function isValidPublicKey(address: string): boolean {
  try {
    new PublicKey(address);
    return true;
  } catch {
    return false;
  }
}

/**
 * Validate if a string is a valid token amount
 */
export function isValidAmount(amount: string): boolean {
  if (!amount || amount.trim() === '') return false;
  
  const num = parseFloat(amount);
  return !isNaN(num) && num > 0 && isFinite(num);
}

/**
 * Format token amount with proper decimals
 */
export function formatTokenAmount(amount: string | number, decimals: number = 6): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  return num.toFixed(decimals);
}

/**
 * Convert token amount to smallest unit (considering decimals)
 */
export function toTokenUnits(amount: string | number, decimals: number = 6): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  return (num * Math.pow(10, decimals)).toString();
}

/**
 * Convert from smallest token units to human readable amount
 */
export function fromTokenUnits(amount: string | number, decimals: number = 6): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  return (num / Math.pow(10, decimals)).toString();
}

/**
 * Calculate price impact percentage
 */
export function calculatePriceImpact(expectedOutput: number, actualOutput: number): number {
  if (expectedOutput === 0) return 0;
  return ((expectedOutput - actualOutput) / expectedOutput) * 100;
}

/**
 * Apply slippage to an amount
 */
export function applySlippage(amount: number, slippagePercent: number): number {
  return amount * (1 - slippagePercent / 100);
}

/**
 * Generate a random transaction signature (for simulation)
 */
export function generateTransactionSignature(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < 88; i++) { // Solana tx signatures are 88 characters
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Sleep for specified milliseconds
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry a function with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      
      if (attempt === maxRetries) {
        throw lastError;
      }
      
      const delay = baseDelay * Math.pow(2, attempt - 1);
      logger.warn(`Attempt ${attempt} failed, retrying in ${delay}ms:`, error);
      await sleep(delay);
    }
  }
  
  throw lastError!;
}

/**
 * Validate order request data
 */
export function validateOrderRequest(order: any): string[] {
  const errors: string[] = [];
  
  if (!order.tokenIn || !order.tokenIn.mint) {
    errors.push('Missing or invalid tokenIn');
  } else if (!isValidPublicKey(order.tokenIn.mint)) {
    errors.push('Invalid tokenIn mint address');
  }
  
  if (!order.tokenOut || !order.tokenOut.mint) {
    errors.push('Missing or invalid tokenOut');
  } else if (!isValidPublicKey(order.tokenOut.mint)) {
    errors.push('Invalid tokenOut mint address');
  }
  
  if (!order.amountIn || !isValidAmount(order.amountIn)) {
    errors.push('Missing or invalid amountIn');
  }
  
  if (!order.walletAddress || !isValidPublicKey(order.walletAddress)) {
    errors.push('Missing or invalid wallet address');
  }
  
  if (order.slippage && (isNaN(order.slippage) || order.slippage < 0 || order.slippage > 100)) {
    errors.push('Slippage must be between 0 and 100');
  }
  
  return errors;
}

/**
 * Truncate string for display
 */
export function truncateString(str: string, maxLength: number = 20): string {
  if (str.length <= maxLength) return str;
  return str.substring(0, maxLength - 3) + '...';
}

/**
 * Calculate time elapsed in human readable format
 */
export function getTimeElapsed(startTime: Date): string {
  const elapsed = Date.now() - startTime.getTime();
  
  if (elapsed < 1000) {
    return `${elapsed}ms`;
  } else if (elapsed < 60000) {
    return `${(elapsed / 1000).toFixed(1)}s`;
  } else if (elapsed < 3600000) {
    return `${(elapsed / 60000).toFixed(1)}m`;
  } else {
    return `${(elapsed / 3600000).toFixed(1)}h`;
  }
}