/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                           ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// ==========================================
// 🔧 ENVIRONMENT + MONITORING
// ==========================================

// Load .env (again, so bot.js can also be required directly in tests)
require('dotenv').config();

// OpenTelemetry auto-instrumentation. MUST be loaded before discord.js
// so it can patch HTTP/WebSocket calls. Requires UPBOT_TOKEN env var,
// otherwise tracing is simply disabled (bot still works).
const monitoringEnabled = Boolean(process.env.UPBOT_TOKEN?.trim());
if (monitoringEnabled) require('@upbothq/discord-bot-monitoring/register');

// ==========================================
// 📦 IMPORTS
// ==========================================

const { Client, GatewayIntentBits, GatewayDispatchEvents } = require('discord.js');
const fs = require('fs');
const path = require('path');

// Local modules
const config = require('./config.js'); // Bot settings (token, lavalink nodes, colors…)
const { printWatermark } = require('./util/pw.js'); // ASCII banner printed at startup
const { initializePlayer } = require('./player.js'); // Creates the Riffy/Lavalink manager

// ==========================================
// 🛡️ GLOBAL ERROR HANDLERS
// ==========================================
// Only explicitly known, recoverable asynchronous failures are ignored.
// An uncaught exception leaves the process in an undefined state; exit so
// the host's restart policy can start a fresh bot instance.
function fatalShutdown(message) {
  try {
    // Write synchronously before exiting. Do not dump raw errors or promises:
    // provider/Discord error objects can include sensitive request details.
    fs.writeSync(2, message + '\n');
  } finally {
    process.exit(1);
  }
}

process.on('unhandledRejection', (reason) => {
  // Known Riffy autoplay edge case.
  if (typeof reason?.message === 'string' && reason.message.includes('Queue is empty')) {
    return;
  }

  // Known Discord interaction expiry and rate-limit rejections.
  if (reason && (reason.code === 10062 || reason.status === 429)) {
    return;
  }

  fatalShutdown('Fatal unhandled rejection; exiting so the host can restart the bot.');
});

process.on('uncaughtException', () => {
  fatalShutdown('Fatal uncaught exception; exiting so the host can restart the bot.');
});

// ==========================================
// 🤖 CLIENT INITIALIZATION
// ==========================================

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.GuildMessages],

  // REST (HTTP) settings — generous timeout + retries for flaky networks
  rest: {
    timeout: 30000,
    retries: 3,
  },

  // WebSocket handshake timeout
  ws: {
    handshakeTimeout: 30000,
  },
});

// Attach config + command registry to the client so commands can access them
client.config = config;
const { loadCommands } = require('./util/commands');
client.commands = loadCommands(config.commandsDir);
console.log('Loaded ' + client.commands.size + ' commands');

// Create the Riffy/Lavalink player manager and attach it as client.riffy
initializePlayer(client);

// ==========================================
// 📊 BOT MONITORING
// ==========================================
// Optional telemetry wrapper (requires UPBOT_TOKEN env var; safe if missing)
if (monitoringEnabled) {
  const { BotMonitor } = require('@upbothq/discord-bot-monitoring');
  new BotMonitor({ client });
}

// ==========================================
// 📂 EVENT LOADER
// ==========================================
// Reads every .js file in /events and registers it on the client.
// Each event file must export { name, once?, execute(client, ...args) }.

const eventsPath = path.join(__dirname, 'events');
const eventFiles = fs.readdirSync(eventsPath).filter((file) => file.endsWith('.js'));

for (const file of eventFiles) {
  const filePath = path.join(eventsPath, file);
  const event = require(filePath);

  if (event.once) {
    client.once(event.name, (...args) => event.execute(client, ...args));
  } else {
    client.on(event.name, (...args) => event.execute(client, ...args));
  }

  // Clear require cache so events can be hot-reloaded during development
  delete require.cache[require.resolve(filePath)];
}

// ==========================================
// 🎙️ RAW EVENT FOR RIFFY (Voice)
// ==========================================
// Riffy needs raw voice state / voice server updates from the gateway
// so it can connect to the voice channel and receive audio from Lavalink.

client.on('raw', (d) => {
  if (![GatewayDispatchEvents.VoiceStateUpdate, GatewayDispatchEvents.VoiceServerUpdate].includes(d.t))
    return;
  console.log(`[Raw] Voice event: ${d.t}`);
  client.riffy.updateVoiceState(d);
});

// ==========================================
// 🚀 LOGIN
// ==========================================
// A failed login is a failed startup, not a healthy idle bot.
client.login(config.TOKEN || process.env.TOKEN).catch(() => {
  fatalShutdown('Discord login failed. Check the bot token, configured intents and network connectivity.');
});

// Print the ASCII startup banner
printWatermark();
