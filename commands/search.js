/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /search <query> — resolves the query, shows the top 5 hits in a select
// menu, and queues whichever the caller picks. Menu expires after 30s.

const { EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ApplicationCommandOptionType, MessageFlags, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

module.exports = {
    name: "search",
    description: "Search for a song and pick from the top 5 results",
    permissions: PermissionFlagsBits.SendMessages,
    options: [{
        name: 'query',
        description: 'Song name to search for',
        // Was a raw `3`; use the enum so it's clear and version-safe
        type: ApplicationCommandOptionType.String,
        required: true
    }],

    run: async (client, interaction) => {
        const query = interaction.options.getString('query');
        if (!interaction.member.voice.channelId) {
            return await interaction.reply({ content: '❌ You need to be in a voice channel.', flags: MessageFlags.Ephemeral });
        }

        await interaction.deferReply();
        const resolve = await client.riffy.resolve({ query, requester: interaction.user.id });

        if (!resolve || !resolve.tracks.length) {
            return await interaction.editReply({ content: '❌ No results found.' });
        }

        // Take the top 5
        const results = resolve.tracks.slice(0, 5);

        const embed = new EmbedBuilder()
            .setColor(config.embedColor)
            .setAuthor({ name: '🔍 Search Results', iconURL: client.user.displayAvatarURL() })
            .setDescription(
                results.map((t, i) => `**${i + 1}.** [${t.info.title}](${t.info.uri}) - \`${t.info.author}\``).join('\n')
            );

        const menu = new ActionRowBuilder().addComponents(
            new StringSelectMenuBuilder()
                .setCustomId('select_track')
                .setPlaceholder('Choose a track to play')
                .addOptions(results.map((t, i) => ({
                    label: t.info.title.substring(0, 50),
                    description: `By ${t.info.author}`.substring(0, 50),
                    value: i.toString()
                })))
        );

        const msg = await interaction.editReply({ embeds: [embed], components: [menu] });

        // 30-second selection window
        const collector = msg.createMessageComponentCollector({ time: 30000 });

        collector.on('collect', async i => {
            // Only the original caller can pick
            if (i.user.id !== interaction.user.id) {
                return i.reply({ content: '❌ This menu is not for you.', flags: MessageFlags.Ephemeral });
            }

            try {
                const track = results[parseInt(i.values[0])];
                track.info.requester = interaction.user.id;

                const player = client.riffy.createConnection({
                    guildId: interaction.guildId,
                    voiceChannel: interaction.member.voice.channelId,
                    textChannel: interaction.channelId,
                    deaf: true
                });

                player.queue.add(track);
                if (!player.playing && !player.paused) player.play();

                await i.update({ content: `✅ Added **${track.info.title}** to the queue.`, embeds: [], components: [] });
            } catch (error) {
                console.error("[Search Collector Error]:", error);
                await i.update({ content: '❌ Failed to play the track. The music node might be offline.', embeds: [], components: [] });
            }
        });
    },
};