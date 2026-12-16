/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /skipto <position> — jumps directly to a track in the queue.
// Position is 1-based: 1 = the next queued track, 2 = the one after, etc.
// Implementation: drop everything before the target, then stop the current
// track so Lavalink immediately starts the new queue[0].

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

            // Must point at a real queued track (1..queue.length)
            if (position < 1 || position > player.queue.length) {
                return await interaction.reply({ content: '❌ Invalid queue position.', flags: MessageFlags.Ephemeral });
            }

            // Drop every queued track BEFORE the target.
            // splice(0, position - 1) removes indices [0 .. position-2], so the
            // track that was at `position - 1` becomes the new queue[0].
            player.queue.splice(0, position - 1);

            // Stop the current track → trackEnd fires → Lavalink starts queue[0]
            player.stop();

            const embed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ name: '⏭️ Skipped', iconURL: client.user.displayAvatarURL() })
                .setDescription(`Skipped to position **#${position}** in the queue.`)
                .setFooter({ text: `Action by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

            await interaction.reply({ embeds: [embed] });
        } catch (error) {
            console.error('[SkipTo Command Error]:', error);
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};