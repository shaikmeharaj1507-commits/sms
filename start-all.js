const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

console.log('====================================================');
console.log(' Starting School & College Management System (SMS)  ');
console.log('====================================================');

// Ensure root .env and server .env are in sync
const rootEnvPath = path.join(__dirname, '.env');
const serverEnvPath = path.join(__dirname, 'server', '.env');
if (!fs.existsSync(rootEnvPath) && fs.existsSync(serverEnvPath)) {
  fs.copyFileSync(serverEnvPath, rootEnvPath);
}

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

// 1. Start Server
console.log('[Setup] Launching Express Backend Server (Port 5000)...');
const server = spawn(npmCmd, ['run', 'dev'], {
  cwd: path.join(__dirname, 'server'),
  stdio: 'inherit',
  shell: true,
});

// 2. Start Client
console.log('[Setup] Launching Vite Frontend Client (Port 5173)...');
const client = spawn(npmCmd, ['run', 'dev'], {
  cwd: path.join(__dirname, 'client'),
  stdio: 'inherit',
  shell: true,
});

const cleanup = () => {
  console.log('\nShutting down SMS development services...');
  server.kill('SIGINT');
  client.kill('SIGINT');
  process.exit(0);
};

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
