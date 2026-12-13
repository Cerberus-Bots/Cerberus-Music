/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

const { EmbedBuilder, MessageFlags, PermissionFlagsBits, AttachmentBuilder } = require('discord.js');
const fs = require("fs");                 
const path = require("path");
const config = require('../config.js');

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

async function nowPlaying(client, interaction) {
    try {
        await interaction.deferReply();

        const player = client.riffy.players.get(interaction.guildId);

        if (!player || !player.current) {
            return await interaction.editReply({ 
                embeds: [new EmbedBuilder().setColor('#ff0000').setDescription('❌ There is no song currently playing.')]
            });
        }

        const track = player.current;

        // Clean up the track title and artist
        const cleanTitle = track.info.title
            .replace(/\(Official (Video|Audio|Music Video|Lyric Video)\)/gi, "")
            .replace(/\[Official (Video|Audio|Music Video|Lyric Video)\]/gi, "")
            .replace(/\(Lyrics\)/gi, "")
            .replace(/\(Visualizer\)/gi, "")
            .trim();
            
        const cleanAuthor = track.info.author.replace(/- Topic$/gi, "").trim();

        // Truncate long titles
        const displayTitle = cleanTitle.length > 25 ? cleanTitle.substring(0, 25) + "..." : cleanTitle;

        const musicardModule = await import("musicard");
        const CardFunction = musicardModule.Calm || musicardModule.Drift || musicardModule.Haze;

        if (!CardFunction) throw new Error(`Could not find a Card function.`);

        // 👇 NEW: Fetch the image into a Buffer 👇
        let albumArtBuffer = null;
        if (track.info.thumbnail) {
            try {
                const response = await fetch(track.info.thumbnail);
                albumArtBuffer = Buffer.from(await response.arrayBuffer());
            } catch (e) {
                console.error("Failed to download album art:", e);
            }
        }
           
        // Pick a random background from the 'backgrounds' folder
        const bgFolder = path.join(__dirname, '..', 'backgrounds'); 
        let backgroundPath = null;

        if (fs.existsSync(bgFolder)) {
            const files = fs.readdirSync(bgFolder).filter(file => 
                file.endsWith('.png') || file.endsWith('.jpg') || file.endsWith('.jpeg')
            );
            if (files.length > 0) {
                const randomBg = files[Math.floor(Math.random() * files.length)];
                backgroundPath = path.join(bgFolder, randomBg);
            }
        }

        const progressPercentage = track.info.isStream ? 100 : Math.min((player.position / track.info.length) * 100, 100);

        const buffer = await CardFunction({
            trackName: displayTitle, 
            artistName: cleanAuthor, 
            albumArt: albumArtBuffer || backgroundPath || '', // 👈 Pass the Buffer here
            progressBar: progressPercentage, 
            timeAdjust: {
                timeStart: formatDuration(player.position),
                timeEnd: track.info.isStream ? "LIVE" : formatDuration(track.info.length)
            }
        });

        const attachment = new AttachmentBuilder(buffer, { name: `np-card.png` });

        // Cleaner embed
        const npEmbed = new EmbedBuilder()
            .setColor(config.embedColor)
            .setAuthor({ name: '🎵 Now Playing', iconURL: client.user.displayAvatarURL() })
            .setImage('attachment://np-card.png')
            .setFooter({ 
                text: `Requested by ${track.info.requester || interaction.user.username}`, 
                iconURL: interaction.user.displayAvatarURL() 
            });

            
        await interaction.editReply({ embeds: [npEmbed], files: [attachment] });

    } catch (error) {
        console.error('[NP Command Error]:', error);
        if (interaction.deferred || interaction.replied) {
            await interaction.editReply({ content: '❌ An error occurred.' });
        } else {
            await interaction.reply({ content: '❌ An error occurred.', flags: MessageFlags.Ephemeral });
        }
    }
}

module.exports = {
    name: "np",
    description: "Displays the currently playing song",
    permissions: PermissionFlagsBits.SendMessages,
    options: [],
    run: nowPlaying,
};