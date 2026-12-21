import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase, addClinic, saveAction } from './database/index.js';
import { readClinic, listClinics } from './database/read.js';
import { PanelError } from './database/write.js';

const assets = new Map([
  ['/index.html', 'text/html; charset=utf-8'],
  ['/bhavi-logo.webp', 'image/webp']
]);

async function jsonBody(req) {
  if (req.headers['content-type'] !== 'application/json') throw new PanelError('Expected JSON.',415);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4 * 1024 * 1024) throw new PanelError('The submitted data exceeds 4 MB.',413);
    chunks.push(chunk);
  }
  let value;
  try { value = JSON.parse(Buffer.concat(chunks).toString()); } catch {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new PanelError('Invalid JSON.');
  return value;
}

export function panelServer(pool) {
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    function json(status, value) {
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(value));
    }
    try {
      const host = req.headers.host;
      const port = req.socket.localPort;
      // APP_HOST in .env (e.g. panel.example.com) allows the live domain.
      const hosts = ['127.0.0.1:'+port, 'localhost:'+port,
        ...(process.env.APP_HOST || '').split(',').map(h => h.trim()).filter(Boolean)];
      // Behind the Apache proxy the Host is 127.0.0.1:port but the browser Origin is the live domain.
      const origins = hosts.flatMap(h => ['http://'+h, 'https://'+h]);
      if (!hosts.includes(host) || (req.headers.origin && !origins.includes(req.headers.origin))) {
        throw new PanelError('Local requests only.',403);
      }
      const path = req.url.split('?')[0];
      if (req.method === 'GET' && path === '/health') return json(200,{app:'smile-care'});
      const assetPath = path.replace(/^\/prototype(?=\/|$)/,'');
      const asset = ['', '/', '/index.php'].includes(assetPath) ? '/index.html' : assetPath;
      if (req.method === 'GET' && assets.has(asset)) {
        const file = readFileSync(new URL('./prototype'+asset,import.meta.url));
        res.writeHead(200,{'Content-Type':assets.get(asset)});
        return res.end(file);
      }
      const route = /^\/api\/clinics(?:\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}))?$/.exec(path);
      if (!route) throw new PanelError('Not found.',404);
      if (req.headers['x-smile-care'] !== 'panel') throw new PanelError('Open the local Smile Care panel.',403);
      const [, id] = route;
      if (req.method === 'GET') {
        if (!id) return json(200, await listClinics(pool));
        const clinic = await readClinic(pool,id);
        if (!clinic) throw new PanelError('Clinic not found.',404);
        return json(200,clinic);
      }
      if (req.method === 'POST') {
        const body = await jsonBody(req);
        if (!id) return json(201,{id:await addClinic(pool,body)});
        return json(200,await saveAction(pool,id,body));
      }
      throw new PanelError('Method not allowed.',405);
    } catch (error) {
      if (error instanceof PanelError) return json(error.status,{error:error.message});
      if (/^(22|23)/.test(error.code)) return json(400,{error:'Check dates, numbers and required fields. No changes saved.'});
      console.error('Smile Care request failed',error.code || error.name);
      json(500,{error:'Database request failed. Check the server and reload before retrying.'});
    }
  });
}

// Used by `node server.js`, and by app.cjs on hosting (cPanel Node.js App / Passenger, pm2).
export async function start() {
  const pool = await openDatabase();
  const server = panelServer(pool);
  // Passenger passes a non-numeric PORT and handles listen itself.
  const port = /^\d+$/.test(process.env.PORT || '') ? Number(process.env.PORT) : (process.env.PORT || 3000);
  server.on('error', async error => {
    await pool.end();
    if (error.code !== 'EADDRINUSE') throw error;
    console.error('Port '+port+' is in use. If Smile Care is already running, open http://127.0.0.1:'+port);
    process.exitCode = 1;
  });
  const bind = process.env.HOST || '127.0.0.1';
  server.listen(port,bind,() => {
    console.log('Smile Care Panel is running at http://'+bind+':'+port);
    console.log('Local PostgreSQL demo. Use test data only. Press Ctrl+C to stop the app.');
  });
  for (const signal of ['SIGINT','SIGTERM']) {
    process.once(signal,() => server.close(() => pool.end()));
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await start();
