const mongoose = require('mongoose');
const dns = require('dns');

// Instruct Node.js c-ares DNS resolver to use Google/Cloudflare public DNS
try {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {}

let isConnecting = false;
let retryTimeout = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return;
  }
  if (isConnecting) {
    return;
  }

  isConnecting = true;

  const atlasUri =
    process.env.MONGODB_URI ||
    'mongodb+srv://apresidentialcollege_db_user:AlaijTgsi0wSjSPi@cluster0.qfcufl5.mongodb.net/';
  const localUri = 'mongodb://127.0.0.1:27017/school_college_sms';

  // 1. Try Atlas URI
  try {
    console.log('[MongoDB] Connecting to MongoDB Atlas cluster...');
    const conn = await mongoose.connect(atlasUri, {
      dbName: 'school_college_sms',
      serverSelectionTimeoutMS: 10000,
    });
    console.log(`[MongoDB] Connected successfully to Atlas host: ${conn.connection.host}`);
    console.log(`[MongoDB] Database: ${conn.connection.db.databaseName}`);
    isConnecting = false;
    if (retryTimeout) {
      clearTimeout(retryTimeout);
      retryTimeout = null;
    }
    return;
  } catch (atlasErr) {
    console.error(`[MongoDB] Atlas Connection Error: ${atlasErr.message}`);
  }

  // 2. Fallback to local MongoDB instance if Atlas is unreachable
  try {
    console.log('[MongoDB] Trying local MongoDB fallback (mongodb://127.0.0.1:27017/school_college_sms)...');
    const conn = await mongoose.connect(localUri, {
      serverSelectionTimeoutMS: 3000,
    });
    console.log(`[MongoDB] Connected successfully to local MongoDB host: ${conn.connection.host}`);
    isConnecting = false;
    return;
  } catch (localErr) {
    console.error(`[MongoDB] Local MongoDB also unavailable: ${localErr.message}`);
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
