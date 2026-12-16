/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /volume <level> — sets the player's volume (0–100) and renders a
// 10-block visual bar in the reply embed.

const { ApplicationCommandOptionType, EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

async function volume(client, interaction) {
    try {
        const player = client.riffy.players.get(interaction.guildId);
        const volume = interaction.options.getInteger('level');

        if (!player) {
            return await interaction.reply({
                embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No active player found.')],
                flags: MessageFlags.Ephemeral
            });
        }

        // Enforce 0–100 (Lavalink accepts higher, but 100 is the sane ceiling)
        if (volume < 0 || volume > 100) {
            return await interaction.reply({
                content: '❌ Volume level must be between 0 and 100.',
                flags: MessageFlags.Ephemeral
            });
        }

        player.setVolume(volume);

        // 10-block progress bar: 5 filled + 5 empty for 50%
        const volumeBlocks = Math.round(volume / 10);
        const bar = `🔊 ${'▮'.repeat(volumeBlocks)}${'▯'.repeat(10 - volumeBlocks)} \`${volume}%\``;

        const embed = new EmbedBuilder()
            .setColor(config.embedColor)
            .setAuthor({ name: '🎛️ Volume Adjusted', iconURL: client.user.displayAvatarURL() })
            .setDescription(`${bar}`)
            .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
            .setTimestamp();

        return await interaction.reply({ embeds: [embed] });

    } catch (error) {
        console.error('[Volume Command Error]:', error);
        await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
    }
}

module.exports = {
    name: "volume",
    description: "Set the volume of the current song",
    permissions: PermissionFlagsBits.SendMessages,
    options: [{
        name: 'level',
        description: 'Volume level (0-100)',
        type: ApplicationCommandOptionType.Integer,
        required: true
    }],
    run: volume
};