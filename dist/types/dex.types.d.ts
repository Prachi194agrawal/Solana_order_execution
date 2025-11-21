export declare enum DexProvider {
    JUPITER = "jupiter",
    ORCA = "orca",
    RAYDIUM = "raydium",
    SERUM = "serum"
}
export interface DexRoute {
    provider: DexProvider;
    inputMint: string;
    outputMint: string;
    inAmount: string;
    outAmount: string;
    priceImpact: number;
    slippageBps: number;
    fees: {
        amount: string;
        mint: string;
        pct: number;
    }[];
    marketInfos: DexMarketInfo[];
}
export interface DexMarketInfo {
    id: string;
    label: string;
    inputMint: string;
    outputMint: string;
    notEnoughLiquidity: boolean;
    inAmount: string;
    outAmount: string;
    priceImpact: number;
    lpFee: {
        amount: string;
        mint: string;
        pct: number;
    };
    platformFee: {
        amount: string;
        mint: string;
        pct: number;
    };
}
export interface SwapParams {
    inputMint: string;
    outputMint: string;
    amount: string;
    slippageBps: number;
    userPublicKey: string;
    wrapUnwrapSOL?: boolean;
    useSharedAccounts?: boolean;
    feeAccount?: string;
}
export interface SwapResult {
    transactionSignature: string;
    inputAmount: string;
    outputAmount: string;
    priceImpact: number;
    fees: {
        totalFee: string;
        swapFee: string;
        platformFee: string;
    };
    route: DexRoute;
}
