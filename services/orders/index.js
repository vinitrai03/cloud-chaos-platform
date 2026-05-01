// ════════════════════════════════════════════════════════════════
// ORDERS MICROSERVICE  — Port 3001
// ════════════════════════════════════════════════════════════════
// WHY THIS FILE EXISTS:
//   In a microservices architecture, this is ONE of three independent
//   services. It handles everything related to "orders" — creating,
//   listing, and tracking customer orders. It knows nothing about
//   inventory or notifications (that's their job). This separation
//   means if Inventory crashes, Orders still works.
// ════════════════════════════════════════════════════════════════

// ── Line 1: Import Express ──────────────────────────────────────
// WHY: Express is a web framework for Node.js. Without it, we'd
//      need hundreds of lines to create an HTTP server. Express
//      makes it 3 lines. It's the industry standard — used by IBM,
//      Uber, and thousands of companies for their APIs.
const express = require('express');

// ── Line 2: Import CORS ─────────────────────────────────────────
// WHY: CORS = Cross-Origin Resource Sharing. Browsers block requests
//      from one domain to another by default (security feature).
//      Our React Dashboard (port 5173) needs to talk to this service
//      (port 3001). Without CORS middleware, the browser refuses.
//      This tells the server: "It's okay to accept requests from
//      other origins (like our dashboard)."
const cors = require('cors');

// ── Line 3: Create the Express App ──────────────────────────────
// WHY: This creates our web application instance. Think of it as
//      "starting the engine" before driving the car. All our routes
//      and middleware will be attached to this 'app' object.
const app = express();

// ── Line 4: Define the Port ─────────────────────────────────────
// WHY: A "port" is like a door number on a building. Port 3001
//      is the specific door where the Orders service listens for
//      requests. We read from environment variable first (cloud
//      deployments set this), and fall back to 3001 locally.
//      This is a cloud best practice — configuration from environment.
const PORT = process.env.PORT || 3001;

// ── Line 5: The Service Name ─────────────────────────────────────
// WHY: We store the service name as a constant so it appears in
//      logs, health checks, and metrics consistently. If we rename
//      the service later, we change it in one place only.
const SERVICE_NAME = 'orders-service';

// ════════════════════════════════════════════════════════════════
// MIDDLEWARE SETUP
// WHY: Middleware = code that runs on EVERY request before it
//      reaches the route handler. Think of it as a security
//      checkpoint at an airport — everyone passes through it.
// ════════════════════════════════════════════════════════════════

// Enable CORS for all routes
// WHY: This attaches the CORS headers to every response automatically.
//      Without this, our dashboard would get "blocked by CORS policy" errors.
app.use(cors());

// Enable JSON body parsing
// WHY: When someone sends a POST request with data (like creating an order),
//      the data arrives as raw text. This middleware converts it to a
//      JavaScript object automatically so we can use req.body.orderName, etc.
app.use(express.json());

// ════════════════════════════════════════════════════════════════
// STATE MANAGEMENT
// WHY: We track service state in memory. In a real system, this
//      would be in a database (Redis, PostgreSQL). For this project,
//      in-memory is fine — and it lets the Chaos Engine modify state.
// ════════════════════════════════════════════════════════════════

// Chaos state — controlled by the Chaos Engine API
// WHY: These flags are what the Chaos Engine will flip to break this service.
//      'chaosMode' can be: 'none' | 'slow' | 'error' | 'killed'
const state = {
  chaosMode: 'none',   // Current chaos experiment running
  delayMs: 0,          // Artificial delay injected (for 'slow' mode)
  startTime: Date.now(), // When the service started (for uptime calculation)
  requestCount: 0,      // Total requests received
  errorCount: 0,        // Total errors returned
};

// Sample order data — simulates a real database
// WHY: We need realistic-looking data to make the project credible.
//      In production, this would come from a real database query.
const orders = [
  { id: 'ORD-001', customer: 'Alice Johnson', product: 'Laptop Pro X1', amount: 89999, status: 'delivered', date: '2025-04-15' },
  { id: 'ORD-002', customer: 'Bob Kumar',     product: 'Wireless Headphones', amount: 3499, status: 'shipped',   date: '2025-04-28' },
  { id: 'ORD-003', customer: 'Priya Sharma',  product: 'Smart Watch S7',      amount: 15999, status: 'processing', date: '2025-05-01' },
  { id: 'ORD-004', customer: 'Rahul Singh',   product: 'USB-C Hub',           amount: 2199, status: 'delivered', date: '2025-04-20' },
  { id: 'ORD-005', customer: 'Meera Patel',   product: 'Mechanical Keyboard', amount: 4599, status: 'pending',   date: '2025-05-02' },
];

// ════════════════════════════════════════════════════════════════
// CHAOS MIDDLEWARE
// WHY: This is the most important part of this service.
//      Before EVERY request is processed, this middleware checks
//      what chaos experiment is currently running and acts accordingly.
//      This simulates real-world failure conditions.
// ════════════════════════════════════════════════════════════════

app.use(async (req, res, next) => {
  // Count every incoming request (for metrics)
  state.requestCount++;

  // ── CHAOS MODE: killed ───────────────────────────────────────
  // WHY: Simulates a service crash / server going down.
  //      Returns HTTP 503 (Service Unavailable) — the standard code
  //      for "I'm down". The dashboard will show this service as RED.
  if (state.chaosMode === 'killed') {
    state.errorCount++;
    return res.status(503).json({
      error: 'Service Unavailable',
      message: `${SERVICE_NAME} is down due to chaos experiment`,
      chaosMode: 'killed',
    });
  }

  // ── CHAOS MODE: error ─────────────────────────────────────────
  // WHY: Simulates a buggy service that returns errors.
  //      HTTP 500 = Internal Server Error. This tests how other
  //      services handle an upstream dependency that keeps failing.
  if (state.chaosMode === 'error') {
    state.errorCount++;
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Simulated application error injected by Chaos Engine',
      chaosMode: 'error',
    });
  }

  // ── CHAOS MODE: slow ─────────────────────────────────────────
  // WHY: Simulates network congestion or a slow database query.
  //      We use a Promise + setTimeout to pause execution.
  //      This tests how the system handles timeouts. If the Orders
  //      service takes 10 seconds to respond, does the dashboard
  //      timeout gracefully or crash? Real-world issue!
  if (state.chaosMode === 'slow' && state.delayMs > 0) {
    await new Promise(resolve => setTimeout(resolve, state.delayMs));
    // After the delay, continue to next middleware (serve normally but slowly)
  }

  // If no chaos or chaos is 'slow' (we've waited), continue normally
  next();
});

// ════════════════════════════════════════════════════════════════
// ROUTES
// WHY: Routes define what URL does what. This is the contract between
//      this service and everything that calls it. Think of routes
//      like menu items in a restaurant — each item does a specific thing.
// ════════════════════════════════════════════════════════════════

// ── Route 1: Root / ──────────────────────────────────────────────
// WHY: A simple welcome response — confirms the service is running.
//      Also serves as a quick sanity check when debugging.
app.get('/', (req, res) => {
  res.json({
    service: SERVICE_NAME,
    version: '1.0.0',
    description: 'Handles order management for the cloud chaos platform',
    endpoints: ['/health', '/metrics', '/orders', '/chaos/state'],
    port: PORT,
  });
});

// ── Route 2: GET /health ─────────────────────────────────────────
// WHY: The health check endpoint is a CRITICAL cloud pattern.
//      Every cloud platform (AWS ECS, Kubernetes, Docker Swarm)
//      pings this endpoint to know if the service is alive.
//      If it returns non-200, the platform restarts the container.
//      Our Chaos Engine uses this to verify its attacks worked.
app.get('/health', (req, res) => {
  // Calculate uptime in seconds
  // WHY: Uptime tells us how long the service has been running
  //      without a restart. A constantly restarting service = problem.
  const uptimeSeconds = Math.floor((Date.now() - state.startTime) / 1000);

  // Determine status based on chaos mode
  // WHY: We report our own status honestly. Even a slow service
  //      should report "degraded" so monitoring tools can detect it.
  let status = 'healthy';
  let httpCode = 200;

  if (state.chaosMode === 'slow') {
    status = 'degraded';
    httpCode = 200; // Still responding, just slow
  } else if (state.chaosMode === 'error') {
    status = 'unhealthy';
    httpCode = 500;
  } else if (state.chaosMode === 'killed') {
    status = 'down';
    httpCode = 503;
  }

  res.status(httpCode).json({
    service: SERVICE_NAME,
    status,                          // 'healthy' | 'degraded' | 'unhealthy' | 'down'
    chaosMode: state.chaosMode,      // What experiment is running
    uptime: `${uptimeSeconds}s`,     // How long running
    timestamp: new Date().toISOString(), // Current time (ISO format = international standard)
    port: PORT,
  });
});

// ── Route 3: GET /metrics ────────────────────────────────────────
// WHY: Metrics are numbers that describe service health over time.
//      This is what Prometheus (Google's monitoring tool) scrapes.
//      Error rate, response time, request count — the "vital signs"
//      of the service. Our dashboard charts these over time.
app.get('/metrics', (req, res) => {
  const uptimeSeconds = Math.floor((Date.now() - state.startTime) / 1000);

  // Calculate error rate as a percentage
  // WHY: Error rate = errors / total requests × 100
  //      This tells us: "Out of every 100 requests, how many failed?"
  //      An error rate above 1% is usually considered a problem.
  const errorRate = state.requestCount > 0
    ? ((state.errorCount / state.requestCount) * 100).toFixed(2)
    : 0;

  res.json({
    service: SERVICE_NAME,
    metrics: {
      totalRequests: state.requestCount,
      totalErrors: state.errorCount,
      errorRate: `${errorRate}%`,
      uptimeSeconds,
      activeOrdersCount: orders.length,
      chaosMode: state.chaosMode,
      artificialDelayMs: state.delayMs,
    },
    collectedAt: new Date().toISOString(),
  });
});

// ── Route 4: GET /orders ─────────────────────────────────────────
// WHY: This is the actual business functionality — return all orders.
//      In a real app, this would query a database. Here we return
//      our in-memory array. The dashboard displays these orders.
app.get('/orders', (req, res) => {
  res.json({
    service: SERVICE_NAME,
    count: orders.length,
    data: orders,
    retrievedAt: new Date().toISOString(),
  });
});

// ── Route 5: GET /chaos/state ────────────────────────────────────
// WHY: The Chaos Engine needs to READ the current state of this service.
//      This endpoint exposes internal state for the engine to query.
//      Think of it as "asking the service how it's feeling."
app.get('/chaos/state', (req, res) => {
  res.json({
    service: SERVICE_NAME,
    chaosMode: state.chaosMode,
    delayMs: state.delayMs,
  });
});

// ── Route 6: POST /chaos/apply ───────────────────────────────────
// WHY: The Chaos Engine WRITES chaos commands to this service.
//      When we click "Kill Orders Service" on the dashboard, the
//      Chaos Engine calls this endpoint with { mode: 'killed' }.
//      This is how chaos is applied at the service level.
app.post('/chaos/apply', (req, res) => {
  // Destructure the chaos command from the request body
  // WHY: Destructuring is modern JavaScript syntax — pulls specific
  //      fields out of an object cleanly.
  const { mode, delayMs = 0 } = req.body;

  // Validate the mode — only accept known chaos modes
  // WHY: Security — we don't want unknown chaos modes being applied.
  //      Always validate input from external sources.
  const validModes = ['none', 'slow', 'error', 'killed'];
  if (!validModes.includes(mode)) {
    return res.status(400).json({
      error: 'Invalid chaos mode',
      validModes,
      received: mode,
    });
  }

  // Apply the chaos state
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

// ════════════════════════════════════════════════════════════════
// START THE SERVER
// WHY: This is the line that actually starts listening for requests.
//      The callback function runs ONCE when the server is ready.
//      We log startup information — this is important for debugging
//      in cloud environments where you check container logs.
// ════════════════════════════════════════════════════════════════

app.listen(PORT, () => {
  console.log('════════════════════════════════════════');
  console.log(`  🚀 ${SERVICE_NAME} started`);
  console.log(`  📡 Listening on port ${PORT}`);
  console.log(`  🔗 http://localhost:${PORT}`);
  console.log(`  ⏰ Started at: ${new Date().toISOString()}`);
  console.log('════════════════════════════════════════');
});
