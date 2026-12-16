/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /autoplay — toggles whether the bot queues related tracks when the queue ends.

const { EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "autoplay",
    description: "Toggle autoplay (plays related songs when the queue ends)",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],

    run: async (client, interaction) => {
        try {
            const player = client.riffy.players.get(interaction.guildId);

            if (!player) {
                return await interaction.reply({
                    embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No active player found.')],
                    flags: MessageFlags.Ephemeral
                });
            }

            // Toggle: undefined -> true, true -> false, false -> true
            player.autoplayEnabled = !player.autoplayEnabled;

            const statusEmoji = player.autoplayEnabled ? '✅' : '❌';
            const statusText  = player.autoplayEnabled ? '**Enabled**' : '**Disabled**';
            const description = player.autoplayEnabled
                ? 'The bot will now automatically play related songs when the queue ends.'
                : 'The bot will now stop and disconnect when the queue ends.';

            const embed = new EmbedBuilder()
                .setColor(player.autoplayEnabled ? '#57F287' : '#ED4245') // green / red
                .setAuthor({ name: 'Autoplay Settings', iconURL: client.user.displayAvatarURL() })
                .setDescription(`${statusEmoji} Autoplay is now ${statusText}.\n\n*${description}*`)
                .setFooter({ text: `Toggled by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

            await interaction.reply({ embeds: [embed] });

        } catch (error) {
            console.error('[Autoplay Command Error]:', error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};