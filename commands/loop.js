/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /loop <mode> — sets loop mode: none, track (current song repeats),
// or queue (entire queue repeats).

const { EmbedBuilder, ApplicationCommandOptionType, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "loop",
    description: "Set the loop mode for the player",
    permissions: PermissionFlagsBits.SendMessages,
    options: [{
        name: 'mode',
        description: 'Loop off, a single track, or the whole queue',
        type: ApplicationCommandOptionType.String,
        required: true,
        choices: [
            { name: 'Off',   value: 'none'  },
            { name: 'Track', value: 'track' },
            { name: 'Queue', value: 'queue' }
        ]
    }],

    run: async (client, interaction) => {
        try {
            const player = client.riffy.players.get(interaction.guildId);
            const mode = interaction.options.getString('mode');

            if (!player) return await interaction.reply({ content: '❌ No active player.', flags: MessageFlags.Ephemeral });

            player.setLoop(mode);

            const embed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ name: '🔁 Loop Updated', iconURL: client.user.displayAvatarURL() })
                .setDescription(`Loop mode has been set to **${mode.toUpperCase()}**.`)
                .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};