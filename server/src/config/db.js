const mongoose = require('mongoose');
const dns = require('dns');
const { ensureMultiTenantBootstrap } = require('../utils/multiTenantBootstrap');

// Instruct Node.js c-ares DNS resolver to use Google/Cloudflare public DNS
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {}

let isConnecting = false;
let retryTimeout = null;
let bootstrapDone = false;

mongoose.connection.on('connected', () => {
  if (!bootstrapDone) {
    bootstrapDone = true;
    ensureMultiTenantBootstrap().catch((err) => {
      console.warn('[MultiTenantBootstrap] Warning:', err.message);
    });
  }
});

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return;
  }
  if (isConnecting) {
    return;
  }

  isConnecting = true;

  const configuredUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  const localUri = 'mongodb://127.0.0.1:27017/school_college_sms';
  const isProd = process.env.NODE_ENV === 'production';

  // 1. Connect using configured environment URI (Atlas or custom MongoDB)
  if (configuredUri) {
    try {
      console.log('[MongoDB] Connecting to configured MongoDB URI...');
      const conn = await mongoose.connect(configuredUri, {
        dbName: process.env.MONGODB_DB_NAME || 'school_college_sms',
        serverSelectionTimeoutMS: 10000,
      });
      console.log(`[MongoDB] Connected successfully to host: ${conn.connection.host}`);
      console.log(`[MongoDB] Database: ${conn.connection.db.databaseName}`);
      isConnecting = false;
      if (retryTimeout) {
        clearTimeout(retryTimeout);
        retryTimeout = null;
      }
      return;
    } catch (atlasErr) {
      console.error(`[MongoDB] Primary Connection Error: ${atlasErr.message}`);
    }
  } else if (isProd) {
    console.error('[MongoDB] CRITICAL: MONGODB_URI (or MONGO_URI) environment variable is not set in production.');
    isConnecting = false;
    return;
  } else {
    console.warn('[MongoDB] MONGODB_URI not set in .env; attempting local development MongoDB...');
  }

  // 2. In non-production only, try local MongoDB instance if primary URI is missing or unreachable
  if (!isProd) {
    try {
      console.log('[MongoDB] Trying local MongoDB (mongodb://127.0.0.1:27017/school_college_sms)...');
      const conn = await mongoose.connect(localUri, {
        serverSelectionTimeoutMS: 3000,
      });
      console.log(`[MongoDB] Connected successfully to local MongoDB host: ${conn.connection.host}`);
      isConnecting = false;
      return;
    } catch (localErr) {
      console.error(`[MongoDB] Local MongoDB unavailable: ${localErr.message}`);
    }
  }

  isConnecting = false;

  // Auto-retry connection in 5 seconds
  if (!retryTimeout) {
    console.log('[MongoDB] Will retry connection in 5 seconds...');
    retryTimeout = setTimeout(() => {
      retryTimeout = null;
      connectDB().catch(() => {});
    }, 5000);
  }
};

mongoose.connection.on('disconnected', () => {
  console.warn('[MongoDB] Connection lost. Attempting to reconnect...');
  if (!retryTimeout) {
    retryTimeout = setTimeout(() => {
      retryTimeout = null;
      connectDB().catch(() => {});
    }, 3000);
  }
});

mongoose.connection.on('reconnected', () => {
  console.log('[MongoDB] Reconnected to database.');
});

module.exports = connectDB;
