/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                           ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// ==========================================
// 🚀 ENTRY POINT
// ==========================================
// This file is intentionally tiny — it just prepares the environment
// and hands off everything else to bot.js.

// Load variables from .env into process.env (TOKEN, OWNER_ID, etc.)
require('dotenv').config();

// Start the bot (client, events, commands, Lavalink, login).
// bot.js also loads config.js itself, so we don't need to require it here.
require('./bot.js');