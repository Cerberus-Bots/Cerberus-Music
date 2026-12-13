/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                        ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

const { InteractionType, PermissionFlagsBits } = require('discord.js');

module.exports = {
    name: 'interactionCreate',
    once: false,
    execute: async (client, interaction) => {
        if (!interaction.isChatInputCommand()) return;

        const command = client.commands.get(interaction.commandName);
        if (!command) return;

        try {
            await command.run(client, interaction); 
        } catch (e) {
            // 👇 IGNORE 10062 (Unknown Interaction) AUTOMATICALLY 👇
            if (e.code === 10062) return; 
            
            console.error(`[Command Error: ${interaction.commandName}]`, e);
            if (!interaction.replied && !interaction.deferred) {
                return interaction.reply({ content: `❌ An error occurred: ${e.message}`, flags: MessageFlags.Ephemeral }).catch(() => {});
            }
        }
    }
};

/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                        ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

