// Shared PHP hosting cannot run the Socket.IO server. Fetch signed-in users'
// pending requests over outbound HTTPS and send each result back once ready.
function connectFps(target, token, clientId, handle) {
  let stopped = false;
  let timer;
  let online = false;
  let failures = 0;
  const controller = new AbortController();
  const endpoint = new URL('/?api=bridge', target);
  const headers = {
    'Content-Type': 'application/json',
    'X-Cerberus-Link': token,
    'X-Cerberus-Client': clientId,
  };
  async function exchange(responses) {
    const response = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      headers,
      body: JSON.stringify({ responses }),
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    if (!Array.isArray(data.jobs)) throw new Error('Invalid dashboard response');
    return data;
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
      if (!failures)
        console.warn('FPS.ms link unavailable. Check HTTPS, site settings and the shared token.', err.name);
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
