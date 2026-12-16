/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /playlist <subcommand> — per-user saved queues.
// Stores track URLs (not full track objects) in playlists.json at repo root,
// keyed by Discord user ID → playlist name → array of URLs.

const { EmbedBuilder, ApplicationCommandOptionType, MessageFlags, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require("../config.js");

// Repo-root playlists.json (one level up from commands/)
const playlistFile = path.join(__dirname, '..', 'playlists.json');

// Load the JSON file, creating it empty if it doesn't exist
function getPlaylists() {
    if (!fs.existsSync(playlistFile)) fs.writeFileSync(playlistFile, '{}');
    return JSON.parse(fs.readFileSync(playlistFile, 'utf8'));
}

module.exports = {
    name: "playlist",
    description: "Manage your custom playlists",
    permissions: PermissionFlagsBits.SendMessages,
    options: [
        {
            name: 'save',
            description: 'Save the current queue to a playlist',
            type: ApplicationCommandOptionType.Subcommand,
            options: [{ name: 'name', description: 'Name of the playlist', type: ApplicationCommandOptionType.String, required: true }]
        },
        {
            name: 'load',
            description: 'Load a saved playlist into the queue',
            type: ApplicationCommandOptionType.Subcommand,
            options: [{ name: 'name', description: 'Name of the playlist', type: ApplicationCommandOptionType.String, required: true }]
        },
        {
            name: 'list',
            description: 'View your saved playlists',
            type: ApplicationCommandOptionType.Subcommand
        },
        {
            name: 'delete',
            description: 'Delete a saved playlist',
            type: ApplicationCommandOptionType.Subcommand,
            options: [{ name: 'name', description: 'Name of the playlist to delete', type: ApplicationCommandOptionType.String, required: true }]
        }
    ],

    run: async (client, interaction) => {
        try {
            const subcommand = interaction.options.getSubcommand();
            const userId = interaction.user.id;
            const playlists = getPlaylists();

            // ---------- SAVE ----------
            if (subcommand === 'save') {
                const player = client.riffy.players.get(interaction.guildId);
                const name = interaction.options.getString('name').toLowerCase();

                if (!player || (!player.current && player.queue.length === 0)) {
                    return await interaction.reply({ content: '❌ There is no music playing or in the queue to save.', flags: MessageFlags.Ephemeral });
                }

                if (!playlists[userId]) playlists[userId] = {};

                // Save current track first, then queue in order
                const tracksToSave = [];
                if (player.current) tracksToSave.push(player.current.info.uri);
                player.queue.forEach(t => tracksToSave.push(t.info.uri));

                playlists[userId][name] = tracksToSave;
                fs.writeFileSync(playlistFile, JSON.stringify(playlists, null, 2));

                await interaction.reply({
                    embeds: [new EmbedBuilder()
                        .setColor(config.embedColor)
                        .setDescription(`✅ Saved **${tracksToSave.length}** tracks to playlist \`${name}\`.`)]
                });
            }

            // ---------- LOAD ----------
            else if (subcommand === 'load') {
                const name = interaction.options.getString('name').toLowerCase();
                if (!playlists[userId] || !playlists[userId][name]) {
                    return await interaction.reply({ content: `❌ You don't have a playlist named \`${name}\`.`, flags: MessageFlags.Ephemeral });
                }

                if (!interaction.member.voice.channelId) {
                    return await interaction.reply({ content: '❌ You need to be in a voice channel.', flags: MessageFlags.Ephemeral });
                }

                await interaction.deferReply();

                const player = client.riffy.createConnection({
                    guildId: interaction.guildId,
                    voiceChannel: interaction.member.voice.channelId,
                    textChannel: interaction.channelId,
                    deaf: true
                });

                const tracks = playlists[userId][name];
                let loadedCount = 0;

                // Resolve each URL and add the first match to the queue
                for (const url of tracks) {
                    const resolve = await client.riffy.resolve({ query: url, requester: interaction.user.id });
                    if (resolve && resolve.tracks.length > 0) {
                        resolve.tracks[0].info.requester = interaction.user.id;
                        player.queue.add(resolve.tracks[0]);
                        loadedCount++;
                    }
                }

                if (!player.playing && !player.paused && player.queue.length > 0) player.play();

                await interaction.editReply({
                    embeds: [new EmbedBuilder()
                        .setColor(config.embedColor)
                        .setDescription(`✅ Loaded **${loadedCount}** tracks from playlist \`${name}\`.`)]
                });
            }

            // ---------- LIST ----------
            else if (subcommand === 'list') {
                const userPlaylists = playlists[userId] || {};
                const list = Object.keys(userPlaylists)
                    .map(n => `• **${n}** (${userPlaylists[n].length} tracks)`)
                    .join('\n') || 'You have no saved playlists.';

                await interaction.reply({
                    embeds: [new EmbedBuilder()
                        .setColor(config.embedColor)
                        .setTitle('Your Playlists')
                        .setDescription(list)]
                });
            }

            // ---------- DELETE ----------
            else if (subcommand === 'delete') {
                const name = interaction.options.getString('name').toLowerCase();
                if (!playlists[userId] || !playlists[userId][name]) {
                    return await interaction.reply({ content: `❌ You don't have a playlist named \`${name}\`.`, flags: MessageFlags.Ephemeral });
                }

                delete playlists[userId][name];
                fs.writeFileSync(playlistFile, JSON.stringify(playlists, null, 2));

                await interaction.reply({
                    embeds: [new EmbedBuilder()
                        .setColor(config.embedColor)
                        .setDescription(`✅ Deleted playlist \`${name}\`.`)]
                });
            }

        } catch (error) {
            console.error('[Playlist Command Error]:', error);
            if (interaction.deferred) interaction.editReply({ content: '❌ An error occurred.' });
            else interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    },
};