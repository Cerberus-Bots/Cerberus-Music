// Only operator-configured nodes are enabled. HTTPS/WSS is opt-in for legacy
// plain-WebSocket settings and the TLS default port is 443.
const MAX_NODES = 10;
const legacyPorts = [2336, 2336, 25022];

function buildNodes(env = process.env) {
  const nodes = [];
  for (let slot = 1; slot <= MAX_NODES; slot++) {
    const host = env['LAVA_HOST_' + slot]?.trim();
    const password = env['LAVA_PASS_' + slot];
    if (!host || !password) continue;
    const invalid = (key) => {
      // Do not log the supplied host or password (which may contain secrets).
      throw new Error('Invalid Lavalink setting LAVA_' + key + '_' + slot);
    };
    // Riffy builds both URLs from host and port; don't allow a URL, embedded
    // credentials, path, query, fragment or port in the host setting.
    if (/[^a-zA-Z0-9.:[\]-]/.test(host)) invalid('HOST');
    try {
      const url = new URL('https://' + host);
      // Bracketed IPv6 is permitted; ports belong in LAVA_PORT_N.
      if (!url.hostname || url.hostname.toLowerCase() !== host.toLowerCase())
        invalid('HOST');
    } catch {
      invalid('HOST');
    }
    const rawSecure = (env['LAVA_SECURE_' + slot] || '').trim().toLowerCase();
    if (rawSecure && rawSecure !== 'true' && rawSecure !== 'false') invalid('SECURE');
    const secure = rawSecure === 'true';
    const rawPort = (env['LAVA_PORT_' + slot] || '').trim();
    const port = rawPort ? Number(rawPort) : secure ? 443 : legacyPorts[slot - 1] || 2333;
    if ((rawPort && !/^\d+$/.test(rawPort)) ||
        !Number.isInteger(port) || port < 1 || port > 65535) invalid('PORT');
    nodes.push({
      name: 'Lava Host #' + slot,
      host,
      port,
      password,
      secure,
      reconnectTimeout: 5000,
      reconnectTries: Infinity,
    });
  }
  return nodes;
}
module.exports = { buildNodes, MAX_NODES };
