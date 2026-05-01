// ════════════════════════════════════════════════════════════════
// NOTIFICATIONS MICROSERVICE  — Port 3003
// ════════════════════════════════════════════════════════════════
// WHY: This service handles all communication to users — emails,
//      SMS, push notifications. It's a perfect chaos target because
//      in real systems, a broken Notifications service means users
//      don't get order confirmations, shipping alerts, etc.
//      Testing: "If Notifications goes down, does Orders still work?"
// ════════════════════════════════════════════════════════════════

const express = require('express');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 3003;
const SERVICE_NAME = 'notifications-service';

app.use(cors());
app.use(express.json());

const state = {
  chaosMode: 'none',
  delayMs: 0,
  startTime: Date.now(),
  requestCount: 0,
  errorCount: 0,
};

// Notification log — simulates a queue of sent/pending notifications
// WHY: In real systems, this would be a message queue (RabbitMQ, Kafka).
//      We simulate it as an in-memory array. This shows understanding
//      of event-driven architecture — a key cloud design pattern.
const notifications = [
  { id: 'N-001', type: 'email',   recipient: 'alice@example.com', subject: 'Order ORD-001 Delivered!',    status: 'sent',    sentAt: '2025-04-15T14:23:00Z' },
  { id: 'N-002', type: 'sms',     recipient: '+91-9876543210',     subject: 'Your order has shipped',       status: 'sent',    sentAt: '2025-04-28T09:15:00Z' },
  { id: 'N-003', type: 'push',    recipient: 'priya-device-token', subject: 'Order processing started',    status: 'sent',    sentAt: '2025-05-01T11:30:00Z' },
  { id: 'N-004', type: 'email',   recipient: 'rahul@example.com',  subject: 'Your payment was received',   status: 'sent',    sentAt: '2025-04-20T16:45:00Z' },
  { id: 'N-005', type: 'email',   recipient: 'meera@example.com',  subject: 'Order confirmed — ORD-005',   status: 'pending', sentAt: null                   },
  { id: 'N-006', type: 'sms',     recipient: '+91-9123456789',     subject: 'Stock alert: Low inventory',  status: 'failed',  sentAt: '2025-05-01T08:00:00Z' },
];

// ── CHAOS MIDDLEWARE ─────────────────────────────────────────────
app.use(async (req, res, next) => {
  state.requestCount++;

  if (state.chaosMode === 'killed') {
    state.errorCount++;
    return res.status(503).json({
      error: 'Service Unavailable',
      message: `${SERVICE_NAME} is down — notifications are not being sent`,
      chaosMode: 'killed',
      impact: 'Users will not receive order confirmations, shipping alerts, or payment receipts',
    });
  }

  if (state.chaosMode === 'error') {
    state.errorCount++;
    return res.status(500).json({
      error: 'Internal Server Error',
      message: 'Notification delivery failed — Chaos Engine error injection',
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
    description: 'Handles email, SMS, and push notifications for all services',
    endpoints: ['/health', '/metrics', '/notifications', '/chaos/state'],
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

  // Notification-specific metrics
  const sentCount    = notifications.filter(n => n.status === 'sent').length;
  const pendingCount = notifications.filter(n => n.status === 'pending').length;
  const failedCount  = notifications.filter(n => n.status === 'failed').length;
  const deliveryRate = notifications.length > 0
    ? ((sentCount / notifications.length) * 100).toFixed(1)
    : 0;

  res.json({
    service: SERVICE_NAME,
    metrics: {
      totalRequests: state.requestCount,
      totalErrors: state.errorCount,
      errorRate: `${errorRate}%`,
      uptimeSeconds,
      notificationsSent: sentCount,
      notificationsPending: pendingCount,
      notificationsFailed: failedCount,
      deliverySuccessRate: `${deliveryRate}%`,
      chaosMode: state.chaosMode,
      artificialDelayMs: state.delayMs,
    },
    collectedAt: new Date().toISOString(),
  });
});

// Get all notifications
app.get('/notifications', (req, res) => {
  res.json({
    service: SERVICE_NAME,
    count: notifications.length,
    data: notifications,
    retrievedAt: new Date().toISOString(),
  });
});

// POST /notifications/send — Simulate sending a new notification
// WHY: This endpoint mimics what Orders would call when a new order
//      is placed. It demonstrates inter-service communication.
//      If Notifications is down (killed), Orders would need to handle
//      the failure gracefully — that's exactly what chaos testing reveals.
app.post('/notifications/send', (req, res) => {
  const { type, recipient, subject } = req.body;

  if (!type || !recipient || !subject) {
    return res.status(400).json({
      error: 'Missing required fields: type, recipient, subject',
    });
  }

  // Create a new notification record
  const newNotification = {
    id: `N-${String(notifications.length + 1).padStart(3, '0')}`,
    type,
    recipient,
    subject,
    status: 'sent',
    sentAt: new Date().toISOString(),
  };

  notifications.push(newNotification);

  res.status(201).json({
    success: true,
    service: SERVICE_NAME,
    notification: newNotification,
    message: `Notification sent via ${type}`,
  });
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
