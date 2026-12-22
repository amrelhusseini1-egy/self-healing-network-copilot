import { spawn } from 'node:child_process';
const procs = [
  spawn('node', ['server/index.mjs'], { stdio: 'inherit' }),
  spawn('npx', ['vite', '--host', '127.0.0.1', '--port', '5173'], { stdio: 'inherit' }),
];
const stop = () => procs.forEach((p) => p.kill('SIGTERM'));
process.on('SIGINT', stop); process.on('SIGTERM', stop);
procs.forEach((p) => p.on('exit', (c) => { if (c) { stop(); process.exit(c); } }));
console.log('Web: http://127.0.0.1:5173  MCP: http://127.0.0.1:8787/api/mcp');
