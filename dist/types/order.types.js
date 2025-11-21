"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEXProvider = exports.OrderStatus = exports.OrderSide = exports.OrderType = void 0;
var OrderType;
(function (OrderType) {
    OrderType["MARKET"] = "market";
    OrderType["LIMIT"] = "limit";
    OrderType["SNIPER"] = "sniper";
})(OrderType || (exports.OrderType = OrderType = {}));
var OrderSide;
(function (OrderSide) {
    OrderSide["BUY"] = "buy";
    OrderSide["SELL"] = "sell";
})(OrderSide || (exports.OrderSide = OrderSide = {}));
var OrderStatus;
(function (OrderStatus) {
    OrderStatus["PENDING"] = "pending";
    OrderStatus["ROUTING"] = "routing";
    OrderStatus["BUILDING"] = "building";
    OrderStatus["SUBMITTED"] = "submitted";
    OrderStatus["CONFIRMED"] = "confirmed";
    OrderStatus["FAILED"] = "failed";
    OrderStatus["CANCELLED"] = "cancelled";
})(OrderStatus || (exports.OrderStatus = OrderStatus = {}));
var DEXProvider;
(function (DEXProvider) {
    DEXProvider["RAYDIUM"] = "raydium";
    DEXProvider["METEORA"] = "meteora";
})(DEXProvider || (exports.DEXProvider = DEXProvider = {}));
//# sourceMappingURL=order.types.js.map