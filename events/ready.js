/*

╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                           ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝

*/ 

const { ActivityType, REST, Routes } = require("discord.js");

module.exports = {
    name: 'clientReady',
    once: true, 
    execute: async (client) => {

        // ==========================================
        // 🎵 1. INITIALIZE MUSIC (RIFFY)
        // ==========================================

        client.riffy.init(client.user.id);

        // ==========================================
        // 💻 2. REGISTER SLASH COMMANDS
        // ==========================================

        const rest = new REST({ version: "10" }).setToken(client.config.TOKEN || process.env.TOKEN);

        try {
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

        // Properly format the activity type from your config (e.g., "WATCHING" or "LISTENING")
        const typeStr = client.config.activityType.charAt(0).toUpperCase() + client.config.activityType.slice(1).toLowerCase();
        const activityType = ActivityType[typeStr];

        if (activityType) {
            client.user.setActivity({ 
                name: client.config.activityName, 
                type: activityType 
            });
        }

        client.errorLog = client.config.errorLog;
    }
};