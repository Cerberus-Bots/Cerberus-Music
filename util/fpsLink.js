const http = require('node:http');
const https = require('node:https');
const { version } = require('../package.json');

function failureReason(error) {
  const status = error.statusCode;
  if (status === 401 || status === 403)
    return 'HTTP ' + status + ' — check DASHBOARD_LINK_TOKEN against link_token and verify the Discord application ID.';
  if (status >= 300 && status < 400)
    return 'HTTP ' + status + ' — redirect blocked. Set DASHBOARD_URL to the final HTTPS origin.';
  if (status) return 'HTTP ' + status + ' — check the FPS.ms site and index.php.';
  const code = error.code;
  if (code === 'ABORT_ERR') return 'Timeout after 12 seconds — check outbound HTTPS from the bot host.';
  if (code === 'ERR_INVALID_CHAR') return 'Invalid header — check the link token for line breaks or non-ASCII characters.';
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return code + ' — check DASHBOARD_URL and DNS.';
  if (code === 'ERR_BRIDGE_REPLY') return 'Invalid dashboard reply — check PHP and the site address.';
  // Never log raw request errors, response bodies or authentication headers.
  if (/^[A-Z][A-Z0-9_]{1,64}$/.test(code)) return code + ' — check outbound HTTPS from the bot host and the site certificate.';
  return 'Unexpected error during dashboard polling.';
}

// Shared PHP hosting cannot run the Socket.IO server. Fetch signed-in users'
// pending requests over outbound HTTPS and send each result back once ready.
function connectFps(target, token, clientId, handle) {
  let stopped = false;
  let timer;
  let online = false;
  let failures = 0;
  let lastFailure;
  const controller = new AbortController();
  const endpoint = new URL('/index.php?api=bridge', target);
  const headers = {
    Accept: 'application/json',
    'User-Agent': `Cerberus-Music/${version}`,
    'Content-Type': 'application/json',
    'X-Cerberus-Link': token,
    'X-Cerberus-Client': clientId,
  };
  async function exchange(responses) {
    const transport = endpoint.protocol === 'https:' ? https : http;
    const body = JSON.stringify({ responses });
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
    // Use Node's native client directly. Never follow redirects with the shared token.
    return new Promise((resolve, reject) => {
      const options = {
        method: 'POST',
        headers: { ...headers, 'Content-Length': Buffer.byteLength(body) },
        signal,
        autoSelectFamily: true,
      };
      const req = transport.request(endpoint, options, (res) => {
        res.on('error', reject);
        if (res.statusCode !== 200) {
          reject(Object.assign(new Error(), { statusCode: res.statusCode }));
          res.destroy();
          return;
        }
        const invalid = Object.assign(new Error(), { code: 'ERR_BRIDGE_REPLY' });
        const chunks = [];
        let size = 0;
        res.on('data', (chunk) => {
          size += chunk.length;
          if (size > 2000000) {
            reject(invalid);
            res.destroy();
          } else chunks.push(chunk);
        });
        res.on('end', () => {
          try {
            const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            if (!Array.isArray(data?.jobs)) return reject(invalid);
            resolve(data);
          } catch {
            reject(invalid);
          }
        });
      });
      req.on('error', reject);
      req.end(body);
    });
  }
  let outbox = {};
  async function poll() {
    if (stopped) return;
    try {
      const { jobs, delay } = await exchange(outbox);
      if (!online) console.log('FPS.ms dashboard connected');
      online = true;
      failures = 0;
      outbox = {};
      await Promise.all(
        jobs.map(async ({ id, request }) => {
          if (!/^[a-f0-9]{32}$/.test(id)) return;
          const result = await handle(request);
          outbox[id] = result;
        }),
      );
      if (!stopped) timer = setTimeout(poll, jobs.length ? 0 : Math.max(1000, Number(delay) || 8000));
    } catch (err) {
      if (stopped) return;
      const reason = failureReason(err);
      if (!failures || reason !== lastFailure) console.warn('FPS.ms link unavailable.', reason);
      lastFailure = reason;
      online = false;
      failures++;
      timer = setTimeout(poll, Math.min(60000, failures * 5000));
    }
  }
  poll();
  return {
    close() {
      stopped = true;
      clearTimeout(timer);
      controller.abort();
    },
  };
}
module.exports = { connectFps };
