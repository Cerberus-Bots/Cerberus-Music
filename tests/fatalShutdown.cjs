const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const path = require('node:path');

// Run the actual startup script in a fresh Node process, without Discord,
// Lavalink, environment files or monitoring connections.
const childScript = String.raw`
  const Module = require('node:module');
  const fs = require('node:fs');
  const { EventEmitter } = require('node:events');
  const originalLoad = Module._load;
  const bot = process.argv[1];
  const scenario = process.argv[2];
  class MockClient extends EventEmitter {
    login() {
      return scenario === 'login'
        ? Promise.reject(new Error('offline test secret'))
        : Promise.resolve('mock');
    }
  }
  Module._load = function (request, parent, ...rest) {
    if (parent?.filename === bot) {
      switch (request) {
        case 'dotenv': return { config() {} };
        case 'discord.js': return {
          Client: MockClient, GatewayIntentBits: {}, GatewayDispatchEvents: {}
        };
        case 'fs': return { ...fs, readdirSync: () => [] };
        case './config.js': return { TOKEN: 'dummy', commandsDir: 'commands' };
        case './util/pw.js': return { printWatermark() {} };
        case './player.js': return { initializePlayer() {} };
        case './util/commands': return { loadCommands: () => new Map() };
      }
      if (request.startsWith('@upbothq/')) throw new Error('Unexpected monitoring');
    }
    return originalLoad.call(this, request, parent, ...rest);
  };
  require(bot);

  switch (scenario) {
    case 'exception':
      setImmediate(() => { throw new Error('offline test secret'); });
      break;
    case 'networkException':
      setImmediate(() => { throw Object.assign(new Error('offline test secret'), { code: 'EPIPE' }); });
      break;
    case 'rejection':
      Promise.reject(new Error('offline test secret'));
      break;
    case 'nonStringMessage':
      Promise.reject({ message: { unexpected: true } });
      break;
    case 'queue':
      Promise.reject(new Error('Queue is empty'));
      break;
    case 'interaction':
      Promise.reject({ code: 10062 });
      break;
    case 'rateLimit':
      Promise.reject({ status: 429 });
      break;
  }
  setTimeout(() => { console.log('still running'); process.exit(0); }, 50);
`;

function run(scenario) {
  const env = { ...process.env, TOKEN: '', UPBOT_TOKEN: '', NODE_OPTIONS: '' };
  const result = spawnSync(process.execPath, [
    '-e', childScript, path.resolve(__dirname, '../bot.js'), scenario,
  ], { env, encoding: 'utf8', timeout: 5000 });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}

for (const [scenario, diagnostic] of [
  ['exception', /Fatal uncaught exception/],
  ['networkException', /Fatal uncaught exception/],
  ['rejection', /Fatal unhandled rejection/],
  ['nonStringMessage', /Fatal unhandled rejection/],
  ['login', /Discord login failed/],
]) {
  test(scenario + ' exits nonzero without logging the raw error', () => {
    const result = run(scenario);
    assert.equal(result.status, 1);
    assert.match(result.stderr, diagnostic);
    assert.doesNotMatch(result.stderr + result.stdout, /offline test secret|still running/);
  });
}
for (const scenario of ['normal', 'queue', 'interaction', 'rateLimit']) {
  test(scenario + ' stays running', () => {
    const result = run(scenario);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /still running/);
    assert.equal(result.stderr, '');
  });
}
