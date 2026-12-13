/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

const { EmbedBuilder, MessageFlags, ApplicationCommandOptionType, PermissionFlagsBits } = require('discord.js');
const config = require("../config.js");

const queueNames = [];
const requesters = new Map(); 

// Helper to format milliseconds into MM:SS or HH:MM:SS
function formatDuration(ms) {
    const seconds = Math.floor((ms / 1000) % 60);
    const minutes = Math.floor((ms / (1000 * 60)) % 60);
    const hours = Math.floor((ms / (1000 * 60 * 60)) % 24);
    
    const formattedSeconds = seconds < 10 ? `0${seconds}` : seconds;
    if (hours > 0) {
        const formattedMinutes = minutes < 10 ? `0${minutes}` : minutes;
        return `${hours}:${formattedMinutes}:${formattedSeconds}`;
    }
    return `${minutes}:${formattedSeconds}`;
}

async function play(client, interaction) {
    try {
        // 1. Voice Channel Check
        if (!interaction.member.voice.channelId) {
            const vcErrorEmbed = new EmbedBuilder()
                .setColor('#ff0000')
                .setAuthor({ name: 'Voice Channel Required', iconURL: client.user.displayAvatarURL() })
                .setDescription('❌ You need to be in a voice channel to use this command.\n\n**Please join a voice channel and try again.**')
                .setFooter({ text: `Requested by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

            return await interaction.reply({ 
                embeds: [vcErrorEmbed], 
                flags: MessageFlags.Ephemeral 
            });
        }

        // 2. Node Check
        if (!client.riffy.nodes || client.riffy.nodes.size === 0) {
            const nodeErrorEmbed = new EmbedBuilder()
                .setColor('#ff0000')
                .setAuthor({ name: 'Node Offline', iconURL: client.user.displayAvatarURL() })
                .setDescription('❌ No music nodes are currently available.\n\n**Please try again in a few seconds.**')
                .setFooter({ text: `Requested by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

            return await interaction.reply({ 
                embeds: [nodeErrorEmbed], 
                flags: MessageFlags.Ephemeral 
            });
        }

        await interaction.deferReply();

        const query = interaction.options.getString('name');
        const player = client.riffy.createConnection({
            guildId: interaction.guildId,
            voiceChannel: interaction.member.voice.channelId,
            textChannel: interaction.channelId,
            deaf: true
        });

        // 👇 CHANGED TO interaction.user.id HERE 👇
        const resolve = await client.riffy.resolve({ query: query, requester: interaction.user.id });

        if (!resolve || typeof resolve !== 'object' || !Array.isArray(resolve.tracks)) {
            throw new TypeError('Invalid response from Lavalink');
        }

        const { loadType, tracks, playlistInfo } = resolve;
        let responseEmbed;

        // --- HANDLE PLAYLISTS ---
        if (loadType === 'playlist') {
            for (const track of tracks) {
                // 👇 CHANGED TO interaction.user.id HERE 👇
                track.info.requester = interaction.user.id; 
                player.queue.add(track);
                queueNames.push(`[${track.info.title} - ${track.info.author}](${track.info.uri})`);
                requesters.set(track.info.uri, interaction.user.id); 
            }
            
            if (!player.playing && !player.paused && player.queue.length > 0) {
                player.play().catch(err => console.error("Playback Error:", err.message));
            }

            responseEmbed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ name: 'Playlist Added to Queue', iconURL: interaction.user.displayAvatarURL() })
                .setTitle(playlistInfo?.name || 'Unknown Playlist')
                .setDescription(`Added **${tracks.length}** tracks to the queue.`)
                .setFooter({ text: `Requested by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

            if (tracks[0]?.info.thumbnail) {
                responseEmbed.setThumbnail(tracks[0].info.thumbnail);
            }
        } 
        // --- HANDLE SINGLE TRACKS & SEARCH RESULTS ---
        else if (loadType === 'search' || loadType === 'track') {
            const track = tracks.shift();
            // 👇 CHANGED TO interaction.user.id HERE 👇
            track.info.requester = interaction.user.id; 

            player.queue.add(track);
            queueNames.push(`[${track.info.title} - ${track.info.author}](${track.info.uri})`);
            requesters.set(track.info.uri, interaction.user.id); 

            if (!player.playing && !player.paused) {
                player.play().catch(() => {});
            }

            responseEmbed = new EmbedBuilder()
                .setColor(config.embedColor)
                .setAuthor({ name: 'Added to Queue', iconURL: interaction.user.displayAvatarURL() })
                .setTitle(track.info.title)
                .setURL(track.info.uri)
                .setDescription(`By **${track.info.author}**\n⏱️ Duration: \`${formatDuration(track.info.length)}\``)
                .setFooter({ text: `Requested by ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() });

            if (track.info.thumbnail) {
                responseEmbed.setThumbnail(track.info.thumbnail);
            }
        } 
        // --- NO RESULTS ---
        else {
            return await interaction.editReply({ 
                embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ No results found.')] 
            });
        }

        // Send the beautiful new embed
        await interaction.editReply({ embeds: [responseEmbed] });

    } catch (error) {
        console.error('[Play Command Error]:', error);
        const errorEmbed = new EmbedBuilder().setColor('#ff0000').setDescription('❌ An error occurred while processing your request.');
        
        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({ embeds: [errorEmbed] }).catch(() => {});
        } else {
            await interaction.reply({ embeds: [errorEmbed], flags: MessageFlags.Ephemeral }).catch(() => {});
        }
    }
}

module.exports = {
    name: "play",
    description: "Play a song from a name or link",
    permissions: PermissionFlagsBits.SendMessages,
    options: [{
        name: 'name',
        description: 'Enter song name / link or playlist',
        type: ApplicationCommandOptionType.String,
        required: true
    }],
    run: play,
    queueNames: queueNames,
    requesters: requesters 
};