# Solana Order Execution Engine

A high-performance order execution engine that processes **Market Orders** with intelligent DEX routing between Raydium and Meteora, featuring real-time WebSocket status updates, queue management, and optional PostgreSQL persistence.

## 🎯 Design Choice: Market Orders

I chose to implement **Market Orders** for immediate execution because:

1. **Immediate Execution**: Market orders provide the clearest demonstration of lifecycle.
2. **Routing Showcase**: Best illustrates multi-DEX quote comparison.

Extension:
- **Limit Orders**: Add price watcher worker triggering execution when limit met.
- **Sniper Orders**: Add launch detector reading program logs and auto-submitting order.

## 🚦 Flow Overview

```
POST /api/orders/execute → returns orderId + WS URL
WS GET /api/orders/execute?orderId=... → stream statuses
Queue Worker → routing → building → submitted → confirmed/failed
```

## 🔐 Persistence
In-memory map + optional PostgreSQL (Prisma). If DB reachable, orders are persisted (create/update). Missing migrations implementation for extended fields can be added easily.

## 📡 Endpoints

| Method | Path | Description |
| ------ | ---- | ----------- |
| POST | /api/orders/execute | Create market order, enqueue, return orderId & WS URL |
| GET | /api/orders/execute (WS) | Create (legacy) or stream existing order (orderId query) |
| GET | /api/orders/:orderId | Order details |
| DELETE | /api/orders/:orderId | Cancel non-executed order |
| GET | /api/orders | List/filter orders |
| GET | /api/orders/system/metrics | Metrics summary |
| GET | /api/orders/system/failures | Failure analytics |
| GET | /api/orders/health | Health check |

## 🔄 HTTP → WebSocket Justification
Fastify cannot upgrade a POST request directly to WebSocket. Pattern used:
1. POST /api/orders/execute creates order and returns orderId + WS URL.
2. Client immediately opens GET /api/orders/execute?orderId=... WebSocket to stream lifecycle.
This preserves spec intent (single logical flow) while conforming to Fastify upgrade limitations.

## 💾 Startup Hydration
On startup the service hydrates in-memory cache from PostgreSQL (if reachable) so historical orders remain accessible via API while enabling low-latency in-memory operations.

## 🔁 WSOL Handling (Mock)
For SOL→token swaps a placeholder wrap step is logged. Real implementation would create a temporary WSOL account, perform swap, then unwrap remaining SOL.

## 🚀 Deployment (Pending)
Public URL: (to add after deploy)
Steps planned: build image, push to registry, deploy with Redis + Postgres (Fly.io / Render), update environment.

## 🎥 Demo Video (Pending)
Will include: 3–5 concurrent orders, routing logs (Raydium vs Meteora), WebSocket status transitions, retry/failure case, metrics endpoint.

## 🧪 Testing Coverage Targets (Work In Progress)
- Routing logic (best price, improvement %) ✅ basic
- Slippage & min output ❌ pending
- Retry exhaustion → failed ❌ pending
- Cancellation flow ❌ pending
- Metrics aggregation ❌ pending
- WebSocket lifecycle confirmed & failed ❌ pending

## 🔄 WebSocket Status Examples
```json
{"type":"status_update","status":"ROUTING","data":{"bestPrice":180.52,"priceImprovement":0.42}}
{"type":"status_update","status":"CONFIRMED","data":{"txHash":"abc...","executedPrice":"180.52"}}
```

## 🧱 Queue
Concurrency 10, rate limit 100/min, up to 3 retries (exponential). Failures exposed via /api/orders/system/failures.

## 🛠 Setup
```bash
git clone <repo>
cd solana-order-execution-engine
pnpm install
cp .env.example .env
pnpm db:push   # optional
pnpm dev       # API
pnpm worker    # worker
```

## 📦 Environment
```
PORT=3000
REDIS_HOST=localhost
REDIS_PORT=6379
DATABASE_URL=postgresql://user:pass@localhost:5432/orders
MOCK_MODE=true
```

## 🧪 Run Tests
```bash
pnpm test
```
(Add more tests to reach ≥10 requirement.)

## 🧬 Extending
Replace mock router methods with Raydium/Meteora SDK calls; enforce min output based on slippage.

## 📉 Persistence Notes
Prisma model stores executedPrice/outputAmount/txHash/error/status for post-mortem analysis.

## ✅ Current Status
Implementation functional; remaining deliverables to finalize:
- Add missing tests to reach ≥10
- Postman collection export
- Deployment URL & video demo
- Enhanced slippage checks

## 🐳 Docker & Compose
```bash
docker compose up --build
# API: http://localhost:3000
```
Services: api, worker, redis, postgres.

## 📦 Postman Collection
Export forthcoming collection: postman/OrderExecutionEngine.postman_collection.json (to be added).

---
Built for educational demonstration.
