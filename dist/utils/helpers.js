"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isValidPublicKey = isValidPublicKey;
exports.isValidAmount = isValidAmount;
exports.formatTokenAmount = formatTokenAmount;
exports.toTokenUnits = toTokenUnits;
exports.fromTokenUnits = fromTokenUnits;
exports.calculatePriceImpact = calculatePriceImpact;
exports.applySlippage = applySlippage;
exports.generateTransactionSignature = generateTransactionSignature;
exports.sleep = sleep;
exports.retryWithBackoff = retryWithBackoff;
exports.validateOrderRequest = validateOrderRequest;
exports.truncateString = truncateString;
exports.getTimeElapsed = getTimeElapsed;
const web3_js_1 = require("@solana/web3.js");
const logger_1 = require("./logger");
function isValidPublicKey(address) {
    try {
        new web3_js_1.PublicKey(address);
        return true;
    }
    catch {
        return false;
    }
}
function isValidAmount(amount) {
    if (!amount || amount.trim() === '')
        return false;
    const num = parseFloat(amount);
    return !isNaN(num) && num > 0 && isFinite(num);
}
function formatTokenAmount(amount, decimals = 6) {
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return num.toFixed(decimals);
}
function toTokenUnits(amount, decimals = 6) {
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return (num * Math.pow(10, decimals)).toString();
}
function fromTokenUnits(amount, decimals = 6) {
    const num = typeof amount === 'string' ? parseFloat(amount) : amount;
    return (num / Math.pow(10, decimals)).toString();
}
function calculatePriceImpact(expectedOutput, actualOutput) {
    if (expectedOutput === 0)
        return 0;
    return ((expectedOutput - actualOutput) / expectedOutput) * 100;
}
function applySlippage(amount, slippagePercent) {
    return amount * (1 - slippagePercent / 100);
}
function generateTransactionSignature() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 88; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
async function retryWithBackoff(fn, maxRetries = 3, baseDelay = 1000) {
    let lastError;
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        }
        catch (error) {
            lastError = error;
            if (attempt === maxRetries) {
                throw lastError;
            }
            const delay = baseDelay * Math.pow(2, attempt - 1);
            logger_1.logger.warn(`Attempt ${attempt} failed, retrying in ${delay}ms:`, error);
            await sleep(delay);
        }
    }
    throw lastError;
}
function validateOrderRequest(order) {
    const errors = [];
    if (!order.tokenIn || !order.tokenIn.mint) {
        errors.push('Missing or invalid tokenIn');
    }
    else if (!isValidPublicKey(order.tokenIn.mint)) {
        errors.push('Invalid tokenIn mint address');
    }
    if (!order.tokenOut || !order.tokenOut.mint) {
        errors.push('Missing or invalid tokenOut');
    }
    else if (!isValidPublicKey(order.tokenOut.mint)) {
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
function truncateString(str, maxLength = 20) {
    if (str.length <= maxLength)
        return str;
    return str.substring(0, maxLength - 3) + '...';
}
function getTimeElapsed(startTime) {
    const elapsed = Date.now() - startTime.getTime();
    if (elapsed < 1000) {
        return `${elapsed}ms`;
    }
    else if (elapsed < 60000) {
        return `${(elapsed / 1000).toFixed(1)}s`;
    }
    else if (elapsed < 3600000) {
        return `${(elapsed / 60000).toFixed(1)}m`;
    }
    else {
        return `${(elapsed / 3600000).toFixed(1)}h`;
    }
}
//# sourceMappingURL=helpers.js.map