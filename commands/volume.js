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

        if (volume < 0 || volume > 100) {
            return await interaction.reply({ 
                content: '❌ Volume level must be between 0 and 100.', 
                flags: MessageFlags.Ephemeral 
            });
        }

        player.setVolume(volume);

        // Create a visual volume bar (10 blocks)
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