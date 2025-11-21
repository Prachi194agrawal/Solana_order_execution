#!/bin/bash

# Create directory structure
mkdir -p src/{config,types,services,routes,workers,utils}
mkdir -p tests/{unit,integration}

# Create all necessary files
touch src/config/database.ts
touch src/config/solana.ts
touch src/types/order.types.ts
touch src/types/dex.types.ts
touch src/services/dex-router.service.ts
touch src/services/order.service.ts
touch src/services/queue.service.ts
touch src/routes/orders.routes.ts
touch src/workers/order-processor.worker.ts
touch src/utils/logger.ts
touch src/utils/helpers.ts
touch src/app.ts
touch tests/unit/dex-router.test.ts
touch tests/unit/queue.test.ts
touch tests/integration/order-flow.test.ts

echo "✅ File structure created successfully!"
