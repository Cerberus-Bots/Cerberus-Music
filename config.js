const website = require('./util/website');
const { palette } = require('./util/brand');
const { buildNodes } = require('./util/lavalinkNodes');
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
  activityName: '/help | ' + new URL(website).hostname, // Text shown under the bot's name
  activityType: "WATCHING",                  // WATCHING / LISTENING / PLAYING / COMPETING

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
  // Only slots with both a host and password are enabled. Set LAVA_SECURE_N
  // to true for a TLS endpoint; plain WebSocket remains the legacy default.
  nodes: buildNodes(),
};
