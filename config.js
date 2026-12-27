const website = require('./util/website');
const { palette } = require('./util/brand');
/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                           ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// ==========================================
// ⚙️ CONFIGURATION
// ==========================================
// Central place for every tunable setting. Imported by bot.js and commands
// as `client.config`. Credentials (bot token, owner ID, Lavalink nodes)
// are loaded from `.env` via `dotenv`.

module.exports = {

  // ---------- Paths ----------
  setupFilePath: './commands/setup.json', // Stores per-guild setup data (channels, roles…)
  commandsDir: './commands',              // Folder scanned by the command loader in bot.js

  // ---------- Appearance ----------
  embedColor: palette.mint,       // Default hex color used for embeds (mint)
  musicardTheme: "themes5",    // Theme name passed to the musicard image generator

  // ---------- Bot Presence (status) ----------
  activityName: '/play • ' + new URL(website).hostname, // Text shown under the bot's name
  activityType: "LISTENING",                  // WATCHING / LISTENING / PLAYING / COMPETING

  // ---------- Links & Icons ----------
  SupportServer: "https://discord.gg/qW7cnFaWqY", // Support invite sent in help/info embeds
  CheckmarkIcon: "https://cdn-icons-png.flaticon.com/512/8832/8832119.png",

  // ---------- Behavior ----------
  embedTimeout: 5,  // Seconds before temporary "now playing" embeds auto-delete
  errorLog: "",     // Optional webhook/ID for logging errors (empty = disabled)

  // ---------- Credentials (from .env) ----------
  TOKEN: process.env.TOKEN,       // Discord bot token
  OWNER_ID: process.env.OWNER_ID, // Your Discord user ID (owner-only commands)

  // ---------- Lavalink Nodes (v4) ----------
  // Riffy connects to the first healthy node and fails over to the next.
  // `secure: false` = plain ws://, `true` = wss:// (SSL).
  // `reconnectTries: Infinity` keeps retrying forever.
  nodes: [
    {
      name: "Lava Host #1",
      host: process.env.LAVA_HOST_1,
      port: Number(process.env.LAVA_PORT_1) || 2336,
      password: process.env.LAVA_PASS_1,
      secure: false,
      reconnectTimeout: 5000,
      reconnectTries: Infinity
    },
    {
      name: "Lava Host #2",
      host: process.env.LAVA_HOST_2,
      port: Number(process.env.LAVA_PORT_2) || 2336,
      password: process.env.LAVA_PASS_2,
      secure: false,
      reconnectTimeout: 5000,
      reconnectTries: Infinity
    },
    {
      name: "Lava Host #3",
      host: process.env.LAVA_HOST_3,
      port: Number(process.env.LAVA_PORT_3) || 25022,
      password: process.env.LAVA_PASS_3,
      secure: false,
      reconnectTimeout: 5000,
      reconnectTries: Infinity
    }
  ].filter(n => n.host && n.password) // drop nodes with no creds
};
