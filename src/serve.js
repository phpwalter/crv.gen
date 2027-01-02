// Local preview server for the generated site (dev only). No dependencies.
//   /                → OUTPUT_PATH (directory URLs serve index.html)
//   AUDIO_URL_BASE/* → AUDIO_ROOT, with range requests so the player can seek
//   a page not there → MAIN_SITE_URL, if set (the design site)
//   API_URL_BASE/*   → crv.api (CRV_API_URL's server), so pages can call the API on their own origin,
//                      as the production web server does
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { config } from './config.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg',
};

function resolveInside(root, urlPath) {
  const p = path.normalize(path.join(root, decodeURIComponent(urlPath)));
  return p === root || p.startsWith(root + path.sep) ? p : null;   // no escaping the root
}

// What the browser may keep, so that the next page does not fetch its lettering and pictures again (the page would first
// draw without them, then shift): fonts and the style sheets named with their version for good, pictures for half a
// minute. Everything else, and a picture after that, is asked for again and only sent if it changed.
function keep(file, url) {
  if (path.extname(file) === '.woff2' || /[?&]v=/.test(url)) return 'max-age=31536000, immutable';
  return /\.(webp|png|jpg|svg)$/.test(file) ? 'max-age=30' : 'no-cache';
}

function send(res, file, req) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return notFound(res, req);
    const type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
    const range = req.headers.range && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if (range) {
      const start = range[1] ? Number(range[1]) : 0;
      const end = range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
      if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
      res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    const headers = { ETag: `"${st.size}-${Math.round(st.mtimeMs)}"`, 'Cache-Control': keep(file, req.url) };
    if (req.headers['if-none-match'] === headers.ETag) { res.writeHead(304, headers); return res.end(); }
    res.writeHead(200, { ...headers, 'Content-Type': type, 'Content-Length': st.size, 'Accept-Ranges': 'bytes' });
    fs.createReadStream(file).pipe(res);
  });
}

// Pass /api/<path> through to crv.api as <CRV_API_URL origin>/<path> (headers, body and status unchanged).
function proxy(req, res, rest) {
  const target = new URL(config.api.url);
  const upstream = http.request({
    hostname: target.hostname, port: target.port || 80, method: req.method,
    path: '/' + rest + (new URL(req.url, 'http://x').search || ''),
    headers: { ...req.headers, host: target.host },
  }, (up) => { res.writeHead(up.statusCode, up.headers); up.pipe(res); });
  upstream.on('error', () => {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: { status: 502, message: `crv.api is not reachable at ${target.origin}` } }));
  });
  req.pipe(upstream);
}

function notFound(res, req) {
  const { pathname, search } = new URL(req.url, 'http://x');
  // The design site has only a few pages: the main site has the rest, and their pictures.
  if (config.mainSiteUrl && ['', '.webp', '.jpg', '.png'].includes(path.extname(pathname))) { res.writeHead(302, { Location: config.mainSiteUrl + pathname + search }); return res.end(); }

  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<!doctype html><title>Not found</title><p style="font-family:Georgia,serif;padding:2rem">Not built yet. <a href="/">Home</a></p>');
}

export function serve() {
  const port = Number(new URL(config.siteUrl).port || 8080);
  const outRoot = path.resolve(config.paths.output);
  const audioRoot = path.resolve(config.paths.audioRoot);
  const audioBase = config.urls.audio + '/';
  const apiBase = config.urls.api + '/';

  http.createServer((req, res) => {
    const urlPath = new URL(req.url, 'http://x').pathname;
    if (urlPath.startsWith(apiBase)) return proxy(req, res, urlPath.slice(apiBase.length));
    let file;
    if (urlPath.startsWith(audioBase)) {
      file = resolveInside(audioRoot, urlPath.slice(audioBase.length));
    } else {
      file = resolveInside(outRoot, urlPath.endsWith('/') ? urlPath + 'index.html' : urlPath);
      if (file && !path.extname(file) && fs.existsSync(path.join(file, 'index.html'))) {
        res.writeHead(301, { Location: urlPath + '/' }); return res.end();
      }
    }
    if (!file) return notFound(res, req);
    send(res, file, req);
  }).listen(port, () => {
    console.log(`Serving ${outRoot} at http://localhost:${port}/  (audio: ${audioBase} → ${audioRoot}; api: ${apiBase} → ${new URL(config.api.url).origin}/)`);
  });
}
