// Only this gateway is published, on IPv4 loopback. Keep the OSS engine private.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/reader.css', ['reader.css', 'text/css']],
  ['/reader.js', ['reader.js', 'text/javascript']],
]);
const options = [
  'x-engine', 'x-respond-with', 'x-target-selector', 'x-remove-selector',
  'x-wait-for-selector', 'x-timeout', 'x-retain-images', 'x-retain-links',
  'x-with-links-summary', 'x-with-images-summary', 'x-max-tokens', 'x-preset',
];

function fail(res, status, message) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ code: status, message }));
}

async function readTarget(req) {
  if (req.method === 'GET') return req.url.slice(1);
  let body = '';
  req.setEncoding('utf8');
  for await (const part of req) {
    body += part;
    if (body.length > 65536) return;
  }
  const type = req.headers['content-type']?.split(';')[0];
  if (type === 'application/x-www-form-urlencoded') return new URLSearchParams(body).get('url');
  if (type === 'application/json') {
    try { return JSON.parse(body)?.url; } catch { return; }
  }
}

createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  const { host, origin, 'sec-fetch-site': site } = req.headers;
  const path = req.url.split('?')[0];
  const landing = req.method === 'GET' && path === '/';
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host) ||
      (origin && origin !== 'http://' + host) || (!landing && site && !['none','same-origin'].includes(site))) {
    return fail(res, 403, 'Open Reader directly on localhost.');
  }
  if (req.method === 'GET' && assets.has(path)) {
    const [file, type] = assets.get(path);
    res.setHeader('Content-Type', type + '; charset=utf-8');
    return res.end(readFileSync(new URL(file, import.meta.url)));
  }
  if (req.method !== 'GET' && !(req.method === 'POST' && path === '/')) {
    return fail(res, 405, 'Use GET /https://… or POST / with a url field.');
  }

  const controller = new AbortController();
  res.on('close', () => controller.abort());
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(200_000)]);
  try {
    if (req.url === '/health') {
      const check = await fetch('http://reader:8081/', {signal});
      await check.body.cancel();
      if (!check.ok) return fail(res, 503, 'Reader is starting.');
      return res.end('OK');
    }
    const url = await readTarget(req);
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url) || !URL.canParse(url) ||
        new URL(url).username || new URL(url).password) {
      return fail(res, 400, 'Enter an HTTP or HTTPS URL without embedded credentials.');
    }
    // Rebuild requests so browser cookies, auth and proxy settings never pass through.
    const json = req.headers.accept?.includes('application/json');
    const headers = { accept: json ? 'application/json' : 'text/plain' };
    for (const key of options) {
      if (req.headers[key]) headers[key] = req.headers[key];
    }
    const result = await fetch('http://reader:8081/', {
      method: 'POST', headers, body: new URLSearchParams({url}), signal,
    });
    res.writeHead(result.status, {'Content-Type': (json ? 'application/json' : 'text/plain') + '; charset=utf-8'});
    await pipeline(Readable.fromWeb(result.body), res);
  } catch (err) {
    if (res.headersSent || res.destroyed) return res.destroy();
    if (err.name === 'TimeoutError') return fail(res, 504, 'The page took too long to respond.');
    fail(res, 502, 'Reader is unavailable. Check Docker and try again.');
  }
}).listen(3000, '0.0.0.0');
