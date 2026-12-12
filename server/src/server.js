const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

// Load environment variables reliably regardless of working directory
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config();

const tenantPlugin = require('./utils/tenantPlugin');
mongoose.plugin(tenantPlugin);

const connectDB = require('./config/db');
const { startDemoTrialJobs } = require('./utils/demoTrial');
const errorHandler = require('./middleware/errorHandler');
const { requireDb } = require('./middleware/requireDb');

const app = express();

// Database Connection
connectDB();
mongoose.connection.once('connected', startDemoTrialJobs);

// Core Middleware
app.use(helmet());
const allowedOrigins = new Set(
  [process.env.CLIENT_URL, ...(process.env.CLIENT_URLS || '').split(',')]
    .map((value) => String(value || '').trim())
    .filter(Boolean)
);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.has(origin)) {
      return callback(null, true);
    }
    if (process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin is not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'X-Institution-Id', 'X-Client-Type'],
}));
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));
app.use(morgan('dev'));

// Health check endpoint with real MongoDB status
app.get('/health', (req, res) => {
  const isConnected = mongoose.connection.readyState === 1;
  res.status(200).json({
    success: true,
    status: 'UP',
    database: {
      connected: isConnected,
      type: 'MongoDB Atlas',
      host: isConnected ? mongoose.connection.host : null,
      name: isConnected && mongoose.connection.db ? mongoose.connection.db.databaseName : null,
      state: ['Disconnected', 'Connected', 'Connecting', 'Disconnecting'][mongoose.connection.readyState] || 'Unknown',
    },
    message: 'School & College Management System API Server Running',
    timestamp: new Date().toISOString()
  });
});

const dbStatusHandler = (req, res) => {
  const isConnected = mongoose.connection.readyState === 1;
  res.status(200).json({
    success: true,
    connected: isConnected,
    type: 'MongoDB Atlas',
    host: isConnected ? mongoose.connection.host : null,
    database: isConnected && mongoose.connection.db ? mongoose.connection.db.databaseName : null,
    readyState: mongoose.connection.readyState,
  });
};

app.get('/api/v1/db-status', dbStatusHandler);
app.get('/db-status', dbStatusHandler);

const authRoutes = require('./routes/authRoutes');
const studentRoutes = require('./routes/studentRoutes');
const teacherRoutes = require('./routes/teacherRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const timetableRoutes = require('./routes/timetableRoutes');
const assignmentRoutes = require('./routes/assignmentRoutes');
const allocationRoutes = require('./routes/allocationRoutes');
const noticeRoutes = require('./routes/noticeRoutes');
const leaveRoutes = require('./routes/leaveRoutes');
const communicationRoutes = require('./routes/communicationRoutes');
const libraryRoutes = require('./routes/libraryRoutes');
const hostelRoutes = require('./routes/hostelRoutes');
const financeRoutes = require('./routes/financeRoutes');
const adminRoutes = require('./routes/adminRoutes');
const academicRoutes = require('./routes/academicRoutes');
const admissionRoutes = require('./routes/admissionRoutes');
const examRoutes = require('./routes/examRoutes');
const documentRoutes = require('./routes/documentRoutes');
const transportRoutes = require('./routes/transportRoutes');
const principalRoutes = require('./routes/principalRoutes');
const realtimeRoutes = require('./routes/realtimeRoutes');
const institutionRoutes = require('./routes/institutionRoutes');
const planRoutes = require('./routes/planRoutes');
const platformNoticeRoutes = require('./routes/platformNoticeRoutes');
const superAdminRoutes = require('./routes/superAdminRoutes');
const sopRoutes = require('./routes/sopRoutes');
const frontDeskRoutes = require('./routes/frontDeskRoutes');
const healthRoutes = require('./routes/healthRoutes');
const gateRoutes = require('./routes/gateRoutes');
const ptmRoutes = require('./routes/ptmRoutes');
const smartIdRoutes = require('./routes/smartIdRoutes');
const substitutionRoutes = require('./routes/substitutionRoutes');
const assessmentRoutes = require('./routes/assessmentRoutes');
const conductRoutes = require('./routes/conductRoutes');

// API Routes Base Endpoint
app.get('/api/v1', (req, res) => {
  res.json({
    success: true,
    message: 'Welcome to School & College Management System API v1',
    version: '1.0.0'
  });
});

const routeMounts = [
  ['/institutions', institutionRoutes],
  ['/plans', planRoutes],
  ['/platform-notices', platformNoticeRoutes],
  ['/super-admin', superAdminRoutes],
  ['/sop', sopRoutes],
  ['/auth', authRoutes],
  ['/students', studentRoutes],
  ['/teachers', teacherRoutes],
  ['/attendance', attendanceRoutes],
  ['/timetable', timetableRoutes],
  ['/assignments', assignmentRoutes],
  ['/allocations', allocationRoutes],
  ['/notices', noticeRoutes],
  ['/leaves', leaveRoutes],
  ['/communication', communicationRoutes],
  ['/library', libraryRoutes],
  ['/hostel', hostelRoutes],
  ['/finance', financeRoutes],
  ['/admin', adminRoutes],
  ['/academics', academicRoutes],
  ['/admissions', admissionRoutes],
  ['/exams', examRoutes],
  ['/documents', documentRoutes],
  ['/transport', transportRoutes],
  ['/principal', principalRoutes],
  ['/realtime', realtimeRoutes],
  ['/front-desk', frontDeskRoutes],
  ['/health', healthRoutes],
  ['/gate', gateRoutes],
  ['/ptm', ptmRoutes],
  ['/smart-id', smartIdRoutes],
  ['/substitutions', substitutionRoutes],
  ['/assessments', assessmentRoutes],
  ['/conduct', conductRoutes],
];

// Mount every API router on both /api/v1/<route> and root /<route> so clients
// configured with or without the /api/v1 suffix work identically.
for (const [mountPath, router] of routeMounts) {
  app.use(`/api/v1${mountPath}`, requireDb, router);
  app.use(mountPath, requireDb, router);
}

// 404 Route Handler
app.use((req, res, next) => {
  res.status(404);
  const error = new Error(`Resource Not Found - ${req.originalUrl}`);
  next(error);
});

// Global Error Handler
app.use(errorHandler);

const DEFAULT_PORT = process.env.PORT || 5000;

const startServer = (port) => {
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`[Express] Server active on port ${port} (0.0.0.0) in ${process.env.NODE_ENV || 'development'} mode`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      const nextPort = Number(port) + 1;
      console.warn(`[Express] Port ${port} is currently occupied. Auto-switching to port ${nextPort}...`);
      startServer(nextPort);
    } else {
      console.error('[Express] Server listener error:', err);
    }
  });
};

startServer(DEFAULT_PORT);

module.exports = app;
