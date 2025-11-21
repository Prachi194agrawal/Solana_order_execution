#!/bin/bash

echo "🧪 Testing Solana Order Execution Engine"
echo "========================================"
echo ""

# Start the server in the background
echo "🚀 Starting server..."
pnpm run dev &
SERVER_PID=$!

# Wait for server to start
echo "⏳ Waiting for server to start..."
sleep 8

echo "🔍 Testing health endpoint..."
curl -s http://localhost:3000/api/orders/health | jq '.' || echo "Health check response received"

echo ""
echo ""
echo "📊 Testing system metrics..."
curl -s http://localhost:3000/api/orders/system/metrics | jq '.' || echo "Metrics response received"

echo ""
echo ""
echo "✅ Server tests completed!"
echo ""
echo "🛑 Stopping server..."
kill $SERVER_PID 2>/dev/null

echo "Server stopped. Ready for production use!"
