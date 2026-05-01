// ════════════════════════════════════════════════════════════════
// INVENTORY MICROSERVICE  — Port 3002
// ════════════════════════════════════════════════════════════════
// WHY: This is a completely separate service from Orders. It manages
//      product stock levels. In real systems, the Orders service would
//      call this service to check if an item is in stock before
//      confirming an order — service-to-service communication.
//      If Inventory goes down, Orders can still process but can't
//      verify stock — this is the kind of resilience we're testing.
// ════════════════════════════════════════════════════════════════

const express = require('express');
const cors = require('cors');
const app = express();

// Port 3002 — different port from Orders (3001) so both can run simultaneously
const PORT = process.env.PORT || 3002;
const SERVICE_NAME = 'inventory-service';

app.use(cors());
app.use(express.json());

// Same chaos state tracking as the Orders service
// WHY: Each service independently manages its own chaos state.
//      This allows the Chaos Engine to break services individually —
//      Inventory can be "killed" while Orders stays "healthy".
const state = {
  chaosMode: 'none',
  delayMs: 0,
  startTime: Date.now(),
  requestCount: 0,
  errorCount: 0,
};

// Sample inventory data — products with stock levels
// WHY: Realistic data makes the dashboard look professional.
//      Stock levels, SKUs, warehouse locations — real inventory concepts.
const inventory = [
  { sku: 'LAP-001', name: 'Laptop Pro X1',         stock: 45,  warehouse: 'WH-Delhi',   price: 89999, reserved: 3  },
  { sku: 'HDP-002', name: 'Wireless Headphones',   stock: 120, warehouse: 'WH-Mumbai',  price: 3499,  reserved: 8  },
  { sku: 'SWT-003', name: 'Smart Watch S7',         stock: 78,  warehouse: 'WH-Delhi',   price: 15999, reserved: 5  },
  { sku: 'HUB-004', name: 'USB-C Hub',              stock: 200, warehouse: 'WH-Chennai', price: 2199,  reserved: 0  },
  { sku: 'KBD-005', name: 'Mechanical Keyboard',   stock: 55,  warehouse: 'WH-Mumbai',  price: 4599,  reserved: 2  },
  { sku: 'MON-006', name: '4K Monitor 27"',         stock: 22,  warehouse: 'WH-Delhi',   price: 34999, reserved: 1  },
  { sku: 'WEB-007', name: 'HD Webcam',              stock: 88,  warehouse: 'WH-Chennai', price: 5499,  reserved: 4  },
];

// ── CHAOS MIDDLEWARE (identical pattern to Orders) ───────────────
// WHY: This is intentional design — all services use the same chaos
//      interface. The Chaos Engine doesn't need to know the internals
//      of each service; it just sends the same commands to all.
app.use(async (req, res, next) => {
  state.requestCount++;

  if (state.chaosMode === 'killed') {
    state.errorCount++;
    return res.status(503).json({
      error: 'Service Unavailable',
      message: `${SERVICE_NAME} is down due to chaos experiment`,
      chaosMode: 'killed',
    });
  }

  if (state.chaosMode === 'error') {
    state.errorCount++;
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Simulated application error injected by Chaos Engine',
      chaosMode: 'error',
    });
  }

  if (state.chaosMode === 'slow' && state.delayMs > 0) {
    await new Promise(resolve => setTimeout(resolve, state.delayMs));
  }

  next();
});

// ── ROUTES ──────────────────────────────────────────────────────

app.get('/', (req, res) => {
  res.json({
    service: SERVICE_NAME,
    version: '1.0.0',
    description: 'Manages product inventory and stock levels',
    endpoints: ['/health', '/metrics', '/inventory', '/inventory/:sku', '/chaos/state'],
  });
});

app.get('/health', (req, res) => {
  const uptimeSeconds = Math.floor((Date.now() - state.startTime) / 1000);

  let status = 'healthy';
  let httpCode = 200;

  if (state.chaosMode === 'slow') { status = 'degraded'; }
  else if (state.chaosMode === 'error') { status = 'unhealthy'; httpCode = 500; }
  else if (state.chaosMode === 'killed') { status = 'down'; httpCode = 503; }

  res.status(httpCode).json({
    service: SERVICE_NAME,
    status,
    chaosMode: state.chaosMode,
    uptime: `${uptimeSeconds}s`,
    timestamp: new Date().toISOString(),
    port: PORT,
  });
});

app.get('/metrics', (req, res) => {
  const uptimeSeconds = Math.floor((Date.now() - state.startTime) / 1000);
  const errorRate = state.requestCount > 0
    ? ((state.errorCount / state.requestCount) * 100).toFixed(2)
    : 0;

  // Inventory-specific metric: total items in stock across all products
  const totalStockUnits = inventory.reduce((sum, item) => sum + item.stock, 0);
  const lowStockItems = inventory.filter(item => item.stock < 30).length;

  res.json({
    service: SERVICE_NAME,
    metrics: {
      totalRequests: state.requestCount,
      totalErrors: state.errorCount,
      errorRate: `${errorRate}%`,
      uptimeSeconds,
      totalProducts: inventory.length,
      totalStockUnits,
      lowStockItems,
      chaosMode: state.chaosMode,
      artificialDelayMs: state.delayMs,
    },
    collectedAt: new Date().toISOString(),
  });
});

// Get all inventory items
app.get('/inventory', (req, res) => {
  res.json({
    service: SERVICE_NAME,
    count: inventory.length,
    data: inventory,
    retrievedAt: new Date().toISOString(),
  });
});

// Get a specific item by SKU (Stock Keeping Unit)
// WHY: ':sku' is a URL parameter — the actual SKU goes in the URL.
//      Example: GET /inventory/LAP-001 returns the laptop entry.
//      This shows RESTful API design — a key cloud/backend skill.
app.get('/inventory/:sku', (req, res) => {
  const item = inventory.find(i => i.sku === req.params.sku);

  if (!item) {
    return res.status(404).json({
      error: 'Not Found',
      message: `SKU ${req.params.sku} not found in inventory`,
    });
  }

  res.json({ service: SERVICE_NAME, data: item });
});

app.get('/chaos/state', (req, res) => {
  res.json({ service: SERVICE_NAME, chaosMode: state.chaosMode, delayMs: state.delayMs });
});

app.post('/chaos/apply', (req, res) => {
  const { mode, delayMs = 0 } = req.body;
  const validModes = ['none', 'slow', 'error', 'killed'];

  if (!validModes.includes(mode)) {
    return res.status(400).json({ error: 'Invalid chaos mode', validModes });
  }

  state.chaosMode = mode;
  state.delayMs = delayMs;

  console.log(`[${SERVICE_NAME}] 🔴 Chaos applied: mode=${mode}, delay=${delayMs}ms`);

  res.json({
    success: true,
    service: SERVICE_NAME,
    appliedChaos: { mode, delayMs },
    message: `Chaos mode '${mode}' activated on ${SERVICE_NAME}`,
  });
});

app.listen(PORT, () => {
  console.log('════════════════════════════════════════');
  console.log(`  🚀 ${SERVICE_NAME} started`);
  console.log(`  📡 Listening on port ${PORT}`);
  console.log(`  🔗 http://localhost:${PORT}`);
  console.log(`  ⏰ Started at: ${new Date().toISOString()}`);
  console.log('════════════════════════════════════════');
});
