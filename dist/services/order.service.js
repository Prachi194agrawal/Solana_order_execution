"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderService = exports.OrderService = void 0;
const order_types_1 = require("../types/order.types");
const logger_1 = require("../utils/logger");
const uuid_1 = require("uuid");
class OrderService {
    orders = new Map();
    async createOrder(orderRequest) {
        const order = {
            ...orderRequest,
            id: (0, uuid_1.v4)(),
            status: order_types_1.OrderStatus.PENDING,
            createdAt: new Date(),
            updatedAt: new Date(),
            retryCount: 0
        };
        this.orders.set(order.id, order);
        logger_1.logger.info(`📝 Order created: ${order.id}`, {
            orderId: order.id,
            type: order.type,
            side: order.side,
            tokenIn: order.tokenIn.symbol,
            tokenOut: order.tokenOut.symbol,
            amountIn: order.amountIn
        });
        return order;
    }
    async getOrder(orderId) {
        return this.orders.get(orderId) || null;
    }
    async getAllOrders() {
        return Array.from(this.orders.values());
    }
    async updateOrderStatus(orderId, status, additionalData) {
        const order = this.orders.get(orderId);
        if (!order) {
            logger_1.logger.warn(`Attempted to update non-existent order: ${orderId}`);
            return null;
        }
        const updatedOrder = {
            ...order,
            status,
            updatedAt: new Date(),
            ...additionalData
        };
        if (status === order_types_1.OrderStatus.CONFIRMED) {
            updatedOrder.executedAt = new Date();
        }
        this.orders.set(orderId, updatedOrder);
        logger_1.logger.info(`🔄 Order status updated: ${orderId} -> ${status}`, {
            orderId,
            status,
            ...(additionalData && Object.keys(additionalData).length > 0 ? { data: additionalData } : {})
        });
        return updatedOrder;
    }
    async setRoutingData(orderId, routingData) {
        const order = this.orders.get(orderId);
        if (!order) {
            return null;
        }
        const updatedOrder = {
            ...order,
            routingData,
            updatedAt: new Date()
        };
        this.orders.set(orderId, updatedOrder);
        return updatedOrder;
    }
    async setSelectedDex(orderId, dex) {
        const order = this.orders.get(orderId);
        if (!order) {
            return null;
        }
        const updatedOrder = {
            ...order,
            selectedDex: dex,
            updatedAt: new Date()
        };
        this.orders.set(orderId, updatedOrder);
        return updatedOrder;
    }
    async incrementRetryCount(orderId) {
        const order = this.orders.get(orderId);
        if (!order) {
            return 0;
        }
        const retryCount = (order.retryCount || 0) + 1;
        const updatedOrder = {
            ...order,
            retryCount,
            updatedAt: new Date()
        };
        this.orders.set(orderId, updatedOrder);
        return retryCount;
    }
    async markOrderFailed(orderId, error) {
        return this.updateOrderStatus(orderId, order_types_1.OrderStatus.FAILED, {
            errorMessage: error
        });
    }
    async markOrderSuccess(orderId, result) {
        return this.updateOrderStatus(orderId, order_types_1.OrderStatus.CONFIRMED, {
            transactionSignature: result.txHash,
            executionPrice: result.executedPrice.toString(),
            actualAmountOut: result.outputAmount.toString(),
            executedAt: new Date()
        });
    }
    async cancelOrder(orderId) {
        const order = this.orders.get(orderId);
        if (!order) {
            logger_1.logger.warn(`Attempted to cancel non-existent order: ${orderId}`);
            return null;
        }
        if (order.status === order_types_1.OrderStatus.CONFIRMED) {
            logger_1.logger.warn(`Cannot cancel already executed order: ${orderId}`);
            return null;
        }
        const cancelledOrder = {
            ...order,
            status: order_types_1.OrderStatus.CANCELLED,
            updatedAt: new Date()
        };
        this.orders.set(orderId, cancelledOrder);
        logger_1.logger.info(`🚫 Order cancelled: ${orderId}`);
        return cancelledOrder;
    }
    async getOrdersByStatus(status) {
        return Array.from(this.orders.values()).filter(order => order.status === status);
    }
    async getOrdersByWallet(walletAddress) {
        return Array.from(this.orders.values()).filter(order => order.walletAddress === walletAddress);
    }
    async getQueueMetrics() {
        const orders = Array.from(this.orders.values());
        const metrics = {
            pending: orders.filter(o => o.status === order_types_1.OrderStatus.PENDING).length,
            routing: orders.filter(o => o.status === order_types_1.OrderStatus.ROUTING).length,
            building: orders.filter(o => o.status === order_types_1.OrderStatus.BUILDING).length,
            submitted: orders.filter(o => o.status === order_types_1.OrderStatus.SUBMITTED).length,
            confirmed: orders.filter(o => o.status === order_types_1.OrderStatus.CONFIRMED).length,
            failed: orders.filter(o => o.status === order_types_1.OrderStatus.FAILED).length,
            cancelled: orders.filter(o => o.status === order_types_1.OrderStatus.CANCELLED).length,
            totalProcessed: orders.length,
            averageExecutionTime: 0
        };
        const completedOrders = orders.filter(o => o.status === order_types_1.OrderStatus.CONFIRMED && o.executedAt);
        if (completedOrders.length > 0) {
            const totalTime = completedOrders.reduce((sum, order) => {
                const executionTime = order.executedAt.getTime() - order.createdAt.getTime();
                return sum + executionTime;
            }, 0);
            metrics.averageExecutionTime = totalTime / completedOrders.length;
        }
        return metrics;
    }
}
exports.OrderService = OrderService;
exports.orderService = new OrderService();
//# sourceMappingURL=order.service.js.map