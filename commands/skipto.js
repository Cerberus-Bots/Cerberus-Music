const { EmbedBuilder, ApplicationCommandOptionType, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "skipto",
    description: "Skip to a specific song in the queue",
    permissions: PermissionFlagsBits.SendMessages,
    options: [{
        name: 'position',
        description: 'The queue position to skip to (e.g., 3)',
        type: ApplicationCommandOptionType.Integer,
        required: true
    }],
    run: async (client, interaction) => {
        try {
            const player = client.riffy.players.get(interaction.guildId);
            const position = interaction.options.getInteger('position');

            if (!player) return await interaction.reply({ content: '❌ No active player.', flags: MessageFlags.Ephemeral });
            if (position < 1 || position > player.queue.length) return await interaction.reply({ content: '❌ Invalid queue position.', flags: MessageFlags.Ephemeral });

            // Remove everything before the requested track
            player.queue.splice(0, position - 1);
            player.stop(); // Triggers next song

            const embed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ name: '⏭️ Skipped', iconURL: client.user.displayAvatarURL() })
                .setDescription(`Skipped to position **#${position}** in the queue.`)
                .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};