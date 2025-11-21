"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.WELL_KNOWN_TOKENS = exports.defaultSolanaConfig = void 0;
exports.getSolanaConnection = getSolanaConnection;
exports.testSolanaConnection = testSolanaConnection;
exports.getSolanaCluster = getSolanaCluster;
exports.getTokenMintBySymbol = getTokenMintBySymbol;
exports.isValidSolanaAddress = isValidSolanaAddress;
exports.getTokenAccountInfo = getTokenAccountInfo;
exports.getMinimumBalanceForRentExemption = getMinimumBalanceForRentExemption;
const web3_js_1 = require("@solana/web3.js");
const logger_1 = require("../utils/logger");
exports.defaultSolanaConfig = {
    rpcUrl: process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
    wsUrl: process.env.SOLANA_WS_URL || 'wss://api.mainnet-beta.solana.com',
    commitment: 'confirmed',
    timeout: 30000,
    maxRetries: 3
};
exports.WELL_KNOWN_TOKENS = {
    SOL: 'So11111111111111111111111111111111111111112',
    USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    RAY: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    SRM: 'SRMuApVNdxXokk5GT7XD5cUUgXMBCoAz2LHeuAoKWRt',
    BTC: '9n4nbM75f5Ui33ZbPYXn59EwSgE8CGsHtAeTH5YFeJ9E',
    ETH: '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs',
    ORCA: 'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE',
    MNGO: 'MangoCzJ36AjZyKwVj3VnYU4GTonjfVEnJmvvWaxLac'
};
let connection = null;
function getSolanaConnection(config = exports.defaultSolanaConfig) {
    if (!connection) {
        connection = new web3_js_1.Connection(config.rpcUrl, {
            commitment: config.commitment,
            wsEndpoint: config.wsUrl,
            confirmTransactionInitialTimeout: config.timeout
        });
        logger_1.logger.info(`Solana connection initialized to ${config.rpcUrl}`);
    }
    return connection;
}
async function testSolanaConnection(config = exports.defaultSolanaConfig) {
    try {
        const conn = getSolanaConnection(config);
        const slot = await conn.getSlot();
        logger_1.logger.info(`Solana connection healthy - Current slot: ${slot}`);
        return true;
    }
    catch (error) {
        logger_1.logger.error('Solana connection health check failed:', error);
        return false;
    }
}
async function getSolanaCluster() {
    try {
        const conn = getSolanaConnection();
        const genesisHash = await conn.getGenesisHash();
        const clusters = {
            '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d': 'mainnet-beta',
            '4uhcVJyU9pJkvQyS88uRDiswHXSCkY3zQawwpjk2NsNY': 'testnet',
            'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG': 'devnet'
        };
        return clusters[genesisHash] || 'unknown';
    }
    catch (error) {
        logger_1.logger.error('Error getting Solana cluster:', error);
        return 'unknown';
    }
}
function getTokenMintBySymbol(symbol) {
    const upperSymbol = symbol.toUpperCase();
    return exports.WELL_KNOWN_TOKENS[upperSymbol] || null;
}
function isValidSolanaAddress(address) {
    try {
        new web3_js_1.PublicKey(address);
        return true;
    }
    catch {
        return false;
    }
}
async function getTokenAccountInfo(tokenMint, owner) {
    try {
        const conn = getSolanaConnection();
        const ownerPubkey = new web3_js_1.PublicKey(owner);
        const mintPubkey = new web3_js_1.PublicKey(tokenMint);
        const tokenAccounts = await conn.getParsedTokenAccountsByOwner(ownerPubkey, { mint: mintPubkey });
        return tokenAccounts.value;
    }
    catch (error) {
        logger_1.logger.error('Error getting token account info:', error);
        return null;
    }
}
async function getMinimumBalanceForRentExemption(dataLength) {
    try {
        const conn = getSolanaConnection();
        return await conn.getMinimumBalanceForRentExemption(dataLength);
    }
    catch (error) {
        logger_1.logger.error('Error getting minimum balance for rent exemption:', error);
        return 0;
    }
}
//# sourceMappingURL=solana.js.map