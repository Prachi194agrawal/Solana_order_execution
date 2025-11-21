import { Connection, PublicKey, Commitment } from '@solana/web3.js';
export interface SolanaConfig {
    rpcUrl: string;
    wsUrl?: string;
    commitment: Commitment;
    timeout: number;
    maxRetries: number;
}
export declare const defaultSolanaConfig: SolanaConfig;
export declare const WELL_KNOWN_TOKENS: {
    SOL: string;
    USDC: string;
    USDT: string;
    RAY: string;
    SRM: string;
    BTC: string;
    ETH: string;
    ORCA: string;
    MNGO: string;
};
export declare function getSolanaConnection(config?: SolanaConfig): Connection;
export declare function testSolanaConnection(config?: SolanaConfig): Promise<boolean>;
export declare function getSolanaCluster(): Promise<string>;
export declare function getTokenMintBySymbol(symbol: string): string | null;
export declare function isValidSolanaAddress(address: string): boolean;
export declare function getTokenAccountInfo(tokenMint: string, owner: string): Promise<{
    pubkey: PublicKey;
    account: import("@solana/web3.js").AccountInfo<import("@solana/web3.js").ParsedAccountData>;
}[] | null>;
export declare function getMinimumBalanceForRentExemption(dataLength: number): Promise<number>;
