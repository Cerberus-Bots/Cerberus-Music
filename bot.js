/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                           ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

require('dotenv').config();                       // ① load env
require("@upbothq/discord-bot-monitoring/register"); // ② instrument
const { Client, GatewayIntentBits, GatewayDispatchEvents, Collection } = require("discord.js");
const { BotMonitor } = require("@upbothq/discord-bot-monitoring");
const fs = require("fs");
const path = require('path');

const config = require("./config.js");
const { printWatermark } = require('./util/pw.js');
const { initializePlayer } = require('./player.js');

// ==========================================
// 🛡️ GLOBAL ERROR HANDLERS (Auto-Heal)
// ==========================================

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
    intents: Object.keys(GatewayIntentBits).map((a) => GatewayIntentBits[a]),
    rest: { 
        timeout: 30000, 
        retries: 3      
    },
    ws: {
        handshakeTimeout: 30000 
    }
});

client.config = config;
client.commands = new Collection();
initializePlayer(client);

// ==========================================
// 📊 BOT MONITORING
// ==========================================

new BotMonitor({ client });

// ==========================================
// 📂 EVENT LOADER
// ==========================================

const eventsPath = path.join(__dirname, 'events');
const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));

for (const file of eventFiles) {
    const filePath = path.join(eventsPath, file);
    const event = require(filePath);
    
    // All events now use the { name, once, execute } format
    if (event.once) {
        client.once(event.name, (...args) => event.execute(client, ...args));
    } else {
        client.on(event.name, (...args) => event.execute(client, ...args));
    }
    
    // Clear cache so commands/events can be updated without restarting the whole bot during development
    delete require.cache[require.resolve(filePath)];
}

// ==========================================
// 💻 COMMAND LOADER
// ==========================================

fs.readdir(config.commandsDir, (err, files) => {
    if (err) return console.error("Error reading commands directory:", err);
    
    // Cleaner way to load commands
    files.filter(f => f.endsWith(".js")).forEach((f) => {
        try {
            const props = require(`${config.commandsDir}/${f}`);
            client.commands.set(props.name, props);
        } catch (error) {
            console.error(`Error loading command ${f}:`, error);
        }
    });
});

// ==========================================
// 🎙️ RAW EVENT FOR RIFFY (Voice)
// ==========================================

client.on("raw", (d) => {
    if (![GatewayDispatchEvents.VoiceStateUpdate, GatewayDispatchEvents.VoiceServerUpdate].includes(d.t)) return;
    client.riffy.updateVoiceState(d);
});

// ==========================================
// 🚀 LOGIN
// ==========================================

client.login(config.TOKEN || process.env.TOKEN).catch((e) => {
    console.log('\x1b[31m%s\x1b[0m', '❌ TOKEN ERROR - Turn On Intents or Reset New Token');
    console.error('ACTUAL ERROR:', e);
});


printWatermark();