import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createEngine } from '../src/core/engine.js';
import { buildMcpServer } from './mcp.mjs';

const engine = createEngine();
const app = express();
app.use(express.json({ limit: '64kb' }));

// Simple per-IP rate limit for the public demo endpoint.
const hits = new Map();
app.use('/api/mcp', (req, res, next) => {
  const key = req.ip || 'local'; const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < 60_000);
  if (list.length >= 120) return res.status(429).json({ error: 'Too many requests; try again in a minute.' });
  list.push(now); hits.set(key, list); next();
});

app.post('/api/mcp', async (req, res) => {
  const server = buildMcpServer(engine);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on('close', () => { transport.close(); server.close(); });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (e) {
    console.error('MCP request failed:', e.message);
    if (!res.headersSent) res.status(500).json({ error: 'MCP request failed' });
  }
});
const noStream = (_req, res) => res.status(405).json({ error: 'Method not allowed' });
app.get('/api/mcp', noStream);
app.delete('/api/mcp', noStream);
app.get('/api/health', (_req, res) => res.json({ ok: true, mode: 'simulated-lab' }));

if (process.env.NODE_ENV === 'production') {
  const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
  app.use(express.static(dist));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}
const port = Number(process.env.PORT || 8787);
app.listen(port, '127.0.0.1', () => console.log(`MCP + API on http://127.0.0.1:${port} (simulated lab only)`));
