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
require("@upbothq/discord-bot-monitoring/register");

// ==========================================
// 📦 IMPORTS
// ==========================================

const { Client, GatewayIntentBits, GatewayDispatchEvents, Collection } = require("discord.js");
const { BotMonitor } = require("@upbothq/discord-bot-monitoring");
const fs = require("fs");
const path = require('path');

// Local modules
const config = require("./config.js");                          // Bot settings (token, lavalink nodes, colors…)
const { printWatermark } = require('./util/pw.js');             // ASCII banner printed at startup
const { initializePlayer } = require('./player.js');            // Creates the Riffy/Lavalink manager
const { startDashboardApi } = require('./util/dashboardApi.js'); // Web Dashboard API (Express + Socket.io)

// ==========================================
// 🛡️ GLOBAL ERROR HANDLERS (Auto-Heal)
// ==========================================
// These prevent the process from crashing on known, non-fatal library bugs.

// Unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
    // 1. Ignore Riffy's internal "Queue is empty" bug during autoplay
    if (reason && reason.message && reason.message.includes("Queue is empty")) {
        return;
    }

    // 2. Ignore Discord "Unknown Interaction" (10062) and Rate Limits (429)
    if (reason && (reason.code === 10062 || reason.status === 429)) {
        return;
    }

    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Uncaught synchronous exceptions
process.on('uncaughtException', (err) => {
    // 3. Ignore common temporary network disconnections
    if (err.code === 'ECONNRESET' || err.code === 'EPIPE') {
        return;
    }

    console.error('Uncaught Exception:', err);
});

// ==========================================
// 🤖 CLIENT INITIALIZATION
// ==========================================

const client = new Client({
    // Enable every gateway intent. NOTE: "Message Content" must also be
    // toggled ON in the Discord Developer Portal or the bot won't connect.
    intents: Object.keys(GatewayIntentBits).map((a) => GatewayIntentBits[a]),

    // REST (HTTP) settings — generous timeout + retries for flaky networks
    rest: {
        timeout: 30000,
        retries: 3
    },

    // WebSocket handshake timeout
    ws: {
        handshakeTimeout: 30000
    }
});

// Attach config + command registry to the client so commands can access them
client.config = config;
client.commands = new Collection();

// Create the Riffy/Lavalink player manager and attach it as client.riffy
initializePlayer(client);

// Start the dashboard API AFTER client.riffy is initialized
startDashboardApi(client);

// ==========================================
// 📊 BOT MONITORING
// ==========================================
// Optional telemetry wrapper (requires UPBOT_TOKEN env var; safe if missing)
new BotMonitor({ client });

// ==========================================
// 📂 EVENT LOADER
// ==========================================
// Reads every .js file in /events and registers it on the client.
// Each event file must export { name, once?, execute(client, ...args) }.

const eventsPath = path.join(__dirname, 'events');
const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));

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
// 💻 COMMAND LOADER
// ==========================================
// Reads every .js file in the commands directory (config.commandsDir)
// and stores it in client.commands keyed by its `name` property.

fs.readdir(config.commandsDir, (err, files) => {
    if (err) return console.error("Error reading commands directory:", err);

    files.filter(f => f.endsWith(".js")).forEach((f) => {
        try {
            const props = require(`${config.commandsDir}/${f}`);
            client.commands.set(props.name, props);
        } catch (error) {
            // One broken command file shouldn't stop the whole bot from starting
            console.error(`Error loading command ${f}:`, error);
        }
    });
});

// ==========================================
// 🎙️ RAW EVENT FOR RIFFY (Voice)
// ==========================================
// Riffy needs raw voice state / voice server updates from the gateway
// so it can connect to the voice channel and receive audio from Lavalink.

client.on("raw", (d) => {
    if (![GatewayDispatchEvents.VoiceStateUpdate, GatewayDispatchEvents.VoiceServerUpdate].includes(d.t)) return;
    console.log(`[Raw] Voice event: ${d.t}`);
    client.riffy.updateVoiceState(d);
});

// ==========================================
// 🚀 LOGIN
// ==========================================
// config.TOKEN is already process.env.TOKEN, so the fallback is just
// a safety net. If login fails, print a friendly hint + the real error.

client.login(config.TOKEN || process.env.TOKEN).catch((e) => {
    console.log('\x1b[31m%s\x1b[0m', '❌ TOKEN ERROR - Turn On Intents or Reset New Token');
    console.error('ACTUAL ERROR:', e);
});

// Print the ASCII startup banner
printWatermark();