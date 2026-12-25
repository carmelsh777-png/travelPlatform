const { spawn } = require('node:child_process');
const { createHash, timingSafeEqual } = require('node:crypto');
const { createReadStream, realpathSync } = require('node:fs');
const { realpath, stat } = require('node:fs/promises');
const { createServer } = require('node:http');
const path = require('node:path');
const { isObject, openState } = require('./state.cjs');

const hosted = process.env.RENDER === 'true' || process.env.TRIP_HOSTED === '1' || process.env.NODE_ENV === 'production';
const host = hosted ? '0.0.0.0' : '127.0.0.1';
const customPort = process.argv.find(arg => arg.startsWith('--port='));
const port = Number(customPort ? customPort.slice('--port='.length) : hosted ? process.env.PORT || 10000 : 4174);
if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  console.error('Use a port between 1024 and 65535.');
  process.exit(1);
}
const root = realpathSync(path.join(__dirname, 'public'));
const url = hosted ? new URL(process.env.TRIP_PUBLIC_ORIGIN || process.env.RENDER_EXTERNAL_URL || '').origin : 'http://' + host + ':' + port;
const authPassword = process.env.TRIP_AUTH_PASSWORD || '';
if (hosted && (!url.startsWith('https://') || !process.env.DATABASE_URL || authPassword.length < 20)) {
  throw new Error('Hosted deployment requires an HTTPS origin, DATABASE_URL and a strong TRIP_AUTH_PASSWORD.');
}
const authUser = process.env.TRIP_AUTH_USER || 'trip';
const hash = value => createHash('sha256').update(value).digest();
const expectedAuth = hash(authUser + ':' + authPassword);
function authorized(request) {
  if (!authPassword) return !hosted;
  const match = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(request.headers.authorization || '');
  return Boolean(match && timingSafeEqual(hash(Buffer.from(match[1], 'base64')), expectedAuth));
}
let state;
async function initState() {
  state = process.env.DATABASE_URL
    ? await require('./cockroach-state.cjs').openCockroachState(process.env.DATABASE_URL)
    : openState(process.env.EASTBOUND_DB_PATH || path.join(__dirname, 'data', 'trip.sqlite'));
}

const media = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ics': 'text/calendar; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml'
};

function sendJson(reply, status, body) {
  reply.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  }).end(JSON.stringify(body));
}

async function stateRequest(request, reply) {
  const authority = request.headers.host;
  const origin = request.headers.origin;
  const allowed = hosted
    ? authority === new URL(url).host && (!origin || origin === url)
    : [host + ':' + port, 'localhost:' + port].includes(authority) && (!origin || origin === 'http://' + authority);
  if (!allowed || request.headers['sec-fetch-site'] === 'cross-site') {
    return sendJson(reply, 403, { error: 'Same-origin requests only' });
  }
  try {
    if (request.method === 'GET') return sendJson(reply, 200, await state.snapshot());
    if (request.method !== 'PATCH' && request.method !== 'POST') {
      reply.setHeader('Allow', 'GET, PATCH, POST');
      return sendJson(reply, 405, { error: 'Method not allowed' });
    }
    if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
      return sendJson(reply, 415, { error: 'Expected JSON' });
    }
    const limit = 8 * 1024 * 1024;
    const chunks = [];
    let length = 0;
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
      length += chunk.length;
      if (length > limit) {
        request.resume();
        reply.setHeader('Connection', 'close');
        return sendJson(reply, 413, { error: 'Request too large' });
      }
      chunks.push(chunk);
    }
    let payload;
    try { payload = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch {}
    if (!isObject(payload)) return sendJson(reply, 400, { error: 'Invalid JSON object' });
    if (request.method === 'POST') return sendJson(reply, 200, await state.importBrowser(payload));
    if (!await state.update(payload)) return sendJson(reply, 400, { error: 'Invalid update' });
    return sendJson(reply, 200, { saved: true });
  } catch (error) {
    console.error('Trip state request failed:', error.code || 'unknown');
    if (!reply.destroyed) sendJson(reply, 500, { error: 'Could not access trip database' });
  }
}

function withinPublic(file) {
  const relative = path.relative(root, file);
  return relative && relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}

const server = createServer(async (request, reply) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, url).pathname);
    if (pathname.includes('\0')) throw new Error('Invalid path');
  } catch {
    reply.writeHead(400).end();
    return;
  }

  reply.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  reply.setHeader('Referrer-Policy', 'no-referrer');
  reply.setHeader('X-Frame-Options', 'DENY');
  reply.setHeader('Cache-Control', 'no-store');
  if (pathname === '/healthz' && (request.method === 'GET' || request.method === 'HEAD')) {
    try {
      if (state.health) await state.health();
      reply.writeHead(200).end();
    } catch {
      reply.writeHead(503).end();
    }
    return;
  }
  if (!authorized(request)) {
    reply.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Private travel planner", charset="UTF-8"' }).end('Authentication required');
    return;
  }
  if (pathname === '/api/state') return stateRequest(request, reply);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    reply.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  const requested = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!withinPublic(requested)) {
    reply.writeHead(403).end();
    return;
  }

  let file;
  let info;
  try {
    file = await realpath(requested);
    if (!withinPublic(file)) {
      reply.writeHead(403).end();
      return;
    }
    info = await stat(file);
    if (!info.isFile()) {
      reply.writeHead(404).end();
      return;
    }
  } catch {
    reply.writeHead(404).end();
    return;
  }

  reply.writeHead(200, {
    'Content-Type': media[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  if (request.method === 'HEAD') {
    reply.end();
    return;
  }

  const stream = createReadStream(file);
  reply.on('close', () => stream.destroy());
  stream.on('error', () => reply.destroy());
  stream.pipe(reply);
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE') {
    console.error('Port ' + port + ' is busy. Close the other server or use --port=4175.');
  } else {
    console.error(error.message);
  }
  process.exitCode = 1;
});

initState().then(() => server.listen(port, host, () => {
  console.log('Eastbound Trip is running at ' + url);
  console.log('Press Ctrl+C in this window to stop the server.');
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    const browser = spawn('explorer.exe', [url], { detached: true, stdio: 'ignore' });
    browser.on('error', () => console.log('Open ' + url + ' in your browser.'));
    browser.unref();
  }
})).catch(err => {
  console.error('Database initialization failed:', err.code || err.name);
  process.exit(1);
});
