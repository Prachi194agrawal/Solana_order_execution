import { Connection, PublicKey, Commitment } from '@solana/web3.js';
import { logger } from '../utils/logger';

/**
 * Solana configuration and connection settings
 */
export interface SolanaConfig {
  rpcUrl: string;
  wsUrl?: string;
  commitment: Commitment;
  timeout: number;
  maxRetries: number;
}

/**
 * Default Solana configuration
 */
export const defaultSolanaConfig: SolanaConfig = {
  rpcUrl: process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
  wsUrl: process.env.SOLANA_WS_URL || 'wss://api.mainnet-beta.solana.com',
  commitment: 'confirmed' as Commitment,
  timeout: 30000, // 30 seconds
  maxRetries: 3
};

/**
 * Well-known token mint addresses
 */
export const WELL_KNOWN_TOKENS = {
  SOL: 'So11111111111111111111111111111111111111112', // Wrapped SOL
  USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  RAY: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
  SRM: 'SRMuApVNdxXokk5GT7XD5cUUgXMBCoAz2LHeuAoKWRt',
  BTC: '9n4nbM75f5Ui33ZbPYXn59EwSgE8CGsHtAeTH5YFeJ9E', // Wrapped BTC
  ETH: '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs', // Wrapped ETH
  ORCA: 'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE',
  MNGO: 'MangoCzJ36AjZyKwVj3VnYU4GTonjfVEnJmvvWaxLac'
};

/**
 * Get Solana connection instance
 */
let connection: Connection | null = null;

export function getSolanaConnection(config: SolanaConfig = defaultSolanaConfig): Connection {
  if (!connection) {
    connection = new Connection(config.rpcUrl, {
      commitment: config.commitment,
      wsEndpoint: config.wsUrl,
      confirmTransactionInitialTimeout: config.timeout
    });

    logger.info(`Solana connection initialized to ${config.rpcUrl}`);
  }

  return connection;
}

/**
 * Test Solana connection health
 */
export async function testSolanaConnection(config: SolanaConfig = defaultSolanaConfig): Promise<boolean> {
  try {
    const conn = getSolanaConnection(config);
    const slot = await conn.getSlot();
    
    logger.info(`Solana connection healthy - Current slot: ${slot}`);
    return true;
  } catch (error) {
    logger.error('Solana connection health check failed:', error);
    return false;
  }
}

/**
 * Get current Solana network cluster
 */
export async function getSolanaCluster(): Promise<string> {
  try {
    const conn = getSolanaConnection();
    const genesisHash = await conn.getGenesisHash();
    
    // Check against known genesis hashes
    const clusters: Record<string, string> = {
      '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d': 'mainnet-beta',
      '4uhcVJyU9pJkvQyS88uRDiswHXSCkY3zQawwpjk2NsNY': 'testnet',
      'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG': 'devnet'
    };

    return clusters[genesisHash] || 'unknown';
  } catch (error) {
    logger.error('Error getting Solana cluster:', error);
    return 'unknown';
  }
}

/**
 * Common token mint addresses for easy reference
 */
export function getTokenMintBySymbol(symbol: string): string | null {
  const upperSymbol = symbol.toUpperCase();
  return WELL_KNOWN_TOKENS[upperSymbol as keyof typeof WELL_KNOWN_TOKENS] || null;
}

/**
 * Validate if an address is a valid Solana public key
 */
export function isValidSolanaAddress(address: string): boolean {
  try {
    new PublicKey(address);
    return true;
  } catch {
    return false;
  }
}

/**
 * Get token account info
 */
export async function getTokenAccountInfo(tokenMint: string, owner: string) {
  try {
    const conn = getSolanaConnection();
    const ownerPubkey = new PublicKey(owner);
    const mintPubkey = new PublicKey(tokenMint);
    
    // This is a simplified version - in production you'd use the Token program
    const tokenAccounts = await conn.getParsedTokenAccountsByOwner(
      ownerPubkey,
      { mint: mintPubkey }
    );
    
    return tokenAccounts.value;
  } catch (error) {
    logger.error('Error getting token account info:', error);
    return null;
  }
}

/**
 * Calculate minimum rent exemption for an account
 */
export async function getMinimumBalanceForRentExemption(dataLength: number): Promise<number> {
  try {
    const conn = getSolanaConnection();
    return await conn.getMinimumBalanceForRentExemption(dataLength);
  } catch (error) {
    logger.error('Error getting minimum balance for rent exemption:', error);
    return 0;
  }
}