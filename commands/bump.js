/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /bump <position> — moves the track at `position` to the top of the queue.

const { EmbedBuilder, ApplicationCommandOptionType, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "bump",
    description: "Move a track to the top of the queue",
    permissions: PermissionFlagsBits.SendMessages,
    options: [{
        name: 'position',
        description: 'The queue position to bump to #1',
        type: ApplicationCommandOptionType.Integer,
        required: true
    }],

    run: async (client, interaction) => {
        const player = client.riffy.players.get(interaction.guildId);
        const pos = interaction.options.getInteger('position');

        if (!player) return await interaction.reply({ content: '❌ No active player.', flags: MessageFlags.Ephemeral });

        // Position is 1-based (what users see), queue is 0-based
        if (pos < 1 || pos > player.queue.length) {
            return await interaction.reply({ content: '❌ Invalid position.', flags: MessageFlags.Ephemeral });
        }

        // Pull it out, then put it at the front
        const track = player.queue.splice(pos - 1, 1)[0];
        player.queue.unshift(track);

        await interaction.reply({
            embeds: [new EmbedBuilder()
                .setColor(config.embedColor)
                .setDescription(`✅ Bumped **${track.info.title}** to position **#1**.`)]
        });
    },
};