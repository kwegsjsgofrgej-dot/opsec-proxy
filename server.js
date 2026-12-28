// Lightweight zero-dependency Node.js proxy backend starter for OPSEC-Hub.
// Note: This handles static/standard HTML & asset rewriting + iframe header stripping.
// Complex JS-heavy apps, anti-bot protections, DRM video, and native apps (e.g. Roblox)
// will not work reliably through a lightweight reverse proxy.

const http = require('node:http');
const { URL } = require('node:url');

const PORT = Number(process.env.PORT || 3000);
const PROXY_KEY = (process.env.PROXY_KEY || '').trim();
const ALLOW_ORIGIN = (process.env.ALLOW_ORIGIN || '*').trim();

function isBlockedHost(hostname) {
  const h = (hostname || '').toLowerCase();
  if (!h || h === 'localhost' || h.endsWith('.localhost') || h === '::1') return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^0\./.test(h)) return true;
  if (/^192\.168\./.test(h) || /^169\.254\./.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
  return false;
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', ALLOW_ORIGIN);
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function proxyHref(targetUrl, key) {
  return '/proxy?url=' + encodeURIComponent(targetUrl) + (key ? '&key=' + encodeURIComponent(key) : '');
}

function rewriteHtml(html, baseUrl, key) {
  const resolveAttr = (quote, attr, raw) => {
    const val = raw.trim();
    if (!val || /^(data:|javascript:|mailto:|tel:|blob:|#)/i.test(val)) {
      return `${attr}=${quote}${raw}${quote}`;
    }
    try {
      const abs = new URL(val, baseUrl).toString();
      if (/^https?:\/\//i.test(abs)) {
        return `${attr}=${quote}${proxyHref(abs, key)}${quote}`;
      }
    } catch (_) {}
    return `${attr}=${quote}${raw}${quote}`;
  };

  let out = html.replace(/\s(href|src|action)=("([^"]*)"|'([^']*)')/gi, (m, attr, _full, dq, sq) => {
    if (dq !== undefined) return ' ' + resolveAttr('"', attr, dq);
    return ' ' + resolveAttr("'", attr, sq || '');
  });

  // Remove meta CSP tags that break proxied embedding
  out = out.replace(/<meta[^>]+http-equiv=["']?content-security-policy["']?[^>]*>/gi, '');

  // Inject small helper notice so clicks stay inside the proxy
  const helper = `<script>document.addEventListener('submit',e=>{const f=e.target;if(!f||!f.action)return;},true);<\/script>`;
  if (/<\/head>/i.test(out)) out = out.replace(/<\/head>/i, helper + '</head>');
  else out = helper + out;
  return out;
}

function rewriteCss(css, baseUrl, key) {
  return css.replace(/url\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (m, q, raw) => {
    const val = raw.trim();
    if (!val || /^(data:|blob:|#)/i.test(val)) return m;
    try {
      const abs = new URL(val, baseUrl).toString();
      if (/^https?:\/\//i.test(abs)) return `url(${q}${proxyHref(abs, key)}${q})`;
    } catch (_) {}
    return m;
  });
}

const server = http.createServer(async (req, res) => {
  setCors(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  let parsed;
  try {
    parsed = new URL(req.url, `http://localhost:${PORT}`);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad request');
    return;
  }

  if (parsed.pathname === '/' || parsed.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('OPSEC-Hub proxy backend online' + (PROXY_KEY ? ' (key required)' : ''));
    return;
  }

  if (parsed.pathname !== '/proxy') {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found. Use /health or /proxy?url=https://example.com');
    return;
  }

  const key = (parsed.searchParams.get('key') || '').trim();
  if (PROXY_KEY && key !== PROXY_KEY) {
    res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Unauthorized: valid PROXY_KEY required.');
    return;
  }

  const rawTarget = (parsed.searchParams.get('url') || '').trim();
  let target;
  try {
    target = new URL(rawTarget);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Invalid URL. Pass ?url=https://example.com');
    return;
  }

  if (!/^https?:$/i.test(target.protocol) || isBlockedHost(target.hostname)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Target URL not allowed.');
    return;
  }

  try {
    const upstream = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
        'Accept': req.headers['accept'] || '*/*',
        'Accept-Language': req.headers['accept-language'] || 'en-US,en;q=0.9',
      },
    });

    const finalUrl = upstream.url || target.toString();
    const ct = upstream.headers.get('content-type') || 'application/octet-stream';

    // Strip headers that prevent iframe display inside OPSEC-Hub
    res.setHeader('Content-Type', ct);
    res.setHeader('X-Proxied-URL', finalUrl);
    res.setHeader('Cache-Control', 'no-store');

    if (ct.includes('text/html')) {
      const html = await upstream.text();
      const rewritten = rewriteHtml(html, finalUrl, key);
      res.writeHead(upstream.status);
      res.end(rewritten);
    } else if (ct.includes('text/css')) {
      const css = await upstream.text();
      res.writeHead(upstream.status);
      res.end(rewriteCss(css, finalUrl, key));
    } else {
      const ab = await upstream.arrayBuffer();
      res.writeHead(upstream.status);
      res.end(Buffer.from(ab));
    }
  } catch (err) {
    res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Upstream fetch failed: ' + (err && err.message ? err.message : 'unknown error'));
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`OPSEC-Hub proxy listening on http://0.0.0.0:${PORT}`);
});
