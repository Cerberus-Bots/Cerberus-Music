/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                           ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// ==========================================
// 🌟 READY EVENT
// ==========================================
// Fires once when the client finishes logging in and caches are populated.
// Does three things: initialise Riffy, register slash commands, set status.
//
// Event name note: discord.js v14.16+ renamed the `ready` event to
// `clientReady` to avoid confusion with the `Client#ready` getter.
// `clientReady` works on current 14.x — if you ever pin to an older
// 14.x release and see no output, swap this back to `ready`.

const { ActivityType, REST, Routes } = require("discord.js");

module.exports = {
    name: 'clientReady',
    once: true,

    execute: async (client) => {

        // ==========================================
        // 🎵 1. INITIALIZE MUSIC (RIFFY)
        // ==========================================
        // Pass the bot's user ID so Riffy can build the correct voice
        // state payloads. Without this, playback silently fails.
        client.riffy.init(client.user.id);

        // ==========================================
        // 💻 2. REGISTER SLASH COMMANDS
        // ==========================================
        // Uses application-level (global) commands via the REST API.
        // Note: global commands can take up to ~1 hour to propagate to all
        // guilds the first time; guild commands (Routes.applicationGuildCommands)
        // propagate instantly but only work in one guild.
        const rest = new REST({ version: "10" })
            .setToken(client.config.TOKEN || process.env.TOKEN);

        try {
            // Map every loaded command into the JSON shape Discord expects.
            // `options` may be undefined for option-less commands — Discord
            // accepts that (or an empty array).
            const commandsArray = client.commands.map(cmd => ({
                name: cmd.name,
                description: cmd.description,
                options: cmd.options
            }));

            await rest.put(Routes.applicationCommands(client.user.id), {
                body: commandsArray,
            });
            console.log('\x1b[36m%s\x1b[0m', '|    🚀 Commands Loaded successfully!');
        } catch (err) {
            console.log('\x1b[31m%s\x1b[0m', '|    ❌ Commands Failed To Load!');
            console.error(err);
        }

        // ==========================================
        // 🌼 3. BOT LOGIN STATUS & ACTIVITY
        // ==========================================
        console.log('\x1b[32m%s\x1b[0m', `|    🌼 Logged in as ${client.user.username}`);

        // config.activityType is stored as an uppercase string like "LISTENING".
        // Title-case it to match the ActivityType enum key (ActivityType.Listening).
        const typeStr = client.config.activityType.charAt(0).toUpperCase()
                      + client.config.activityType.slice(1).toLowerCase();
        const activityType = ActivityType[typeStr];

        if (activityType !== undefined) {
            client.user.setActivity({
                name: client.config.activityName,
                type: activityType
            });
        }

        // Expose config.errorLog on the client for use by any command that
        // wants to log to a webhook / channel (currently unused but wired up).
        client.errorLog = client.config.errorLog;
    }
};