/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                           ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

const { Riffy } = require("riffy");
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } = require("discord.js");
const fs = require("fs");                 
const path = require("path");
const config = require("./config.js");

function initializePlayer(client) {
    const currentTrackMessages = new Map(); 

    const nodes = config.nodes.map(node => ({
        name: node.name,
        host: node.host,
        port: node.port,
        password: node.password,
        secure: node.secure,
        reconnectTimeout: 5000,
        reconnectTries: Infinity
    }));

    client.riffy = new Riffy(client, nodes, {
        send: (payload) => {
            const guild = client.guilds.cache.get(payload.d.guild_id);
            if (guild) guild.shard.send(payload);
        },
        defaultSearchPlatform: "ytsearch",
        restVersion: "v4"
    });

    // ==========================================
    // 🟢 NODE EVENTS
    // ==========================================
    client.riffy.on("nodeConnect", node => console.log(`[Lavalink] Node "${node.name}" connected.`));
    
    client.riffy.on("nodeError", (node, error) => {
        if (error && error.message && (error.message.includes("SegmentsLoaded") || error.message.includes("SegmentSkipped"))) return;
        const nodeName = node && node.name ? node.name : "Unknown";
        console.error(`[Lavalink Error] Node "${nodeName}": ${error.message}`);
    });
    
    // ==========================================
    // 🎵 TRACK EVENTS
    // ==========================================
    client.riffy.on("trackStart", async (player, track) => {
        const channel = client.channels.cache.get(player.textChannel);
        if (!channel) return;

        try {
            const cleanTitle = track.info.title
                .replace(/\(Official (Video|Audio|Music Video|Lyric Video)\)/gi, "")
                .replace(/\[Official (Video|Audio|Music Video|Lyric Video)\]/gi, "")
                .replace(/\(Lyrics\)/gi, "")
                .replace(/\(Visualizer\)/gi, "")
                .trim();
                
            const cleanAuthor = track.info.author.replace(/- Topic$/gi, "").trim();
            const displayTitle = cleanTitle.length > 25 ? cleanTitle.substring(0, 25) + "..." : cleanTitle;

            const musicardModule = await import("musicard");
            const CardFunction = musicardModule.Calm || musicardModule.Drift || musicardModule.Haze;

            if (!CardFunction) throw new Error(`Could not find a Card function.`);

            let albumArtBuffer = null;
            if (track.info.thumbnail) {
                try {
                    const response = await fetch(track.info.thumbnail);
                    albumArtBuffer = Buffer.from(await response.arrayBuffer());
                } catch (e) {
                    console.error("Failed to download album art:", e);
                }
            }

            const bgFolder = path.join(__dirname, 'backgrounds');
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
                albumArt: albumArtBuffer || backgroundPath || '', 
                progressBar: progressPercentage, 
                timeAdjust: {
                    timeStart: "0:00",
                    timeEnd: track.info.isStream ? "LIVE" : new Date(track.info.length).toISOString().substr(14, 5)
                }
            });

            const attachment = new AttachmentBuilder(buffer, { name: `musicard.png` });

            const embed = new EmbedBuilder()
                .setAuthor({ name: 'Now Playing', iconURL: config.MusicIcon })
                .setDescription('**Controls:**\n🔁 `Loop` • ❌ `Disable` • ⏭️ `Skip` • 📜 `Queue` • 🗑️ `Clear`\n⏹️ `Stop` • ⏸️ `Pause` • ▶️ `Resume` • 🔊 `Vol +` • 🔉 `Vol -`\n\n**Other Commands:**\n`/autoplay` • `/247` • `/filter` • `/grab` • `/replay` • `/seek` • `/loop` • `/np`')
                .setImage('attachment://musicard.png')
                .setColor(config.embedColor)
                .setFooter({ text: `Requested by ${track.info.requester ? `<@${track.info.requester}>` : "Unknown"}` });
            const message = await channel.send({ 
                embeds: [embed], 
                files: [attachment], 
                components: [createActionRow1(false), createActionRow2(false)] 
            });
            
            currentTrackMessages.set(player.guildId, message.id);

            const collector = message.createMessageComponentCollector({ 
                filter: i => ['loopToggle', 'skipTrack', 'disableLoop', 'showQueue', 'clearQueue', 'stopTrack', 'pauseTrack', 'resumeTrack', 'volumeUp', 'volumeDown'].includes(i.customId) 
            });

            collector.on('collect', async i => {
                await i.deferUpdate();

                if (!i.member.voice.channel || i.member.voice.channel.id !== player.voiceChannel) {
                    const vcEmbed = new EmbedBuilder().setColor(config.embedColor).setDescription('🔒 **You need to be in the same voice channel to use controls!**');
                    return sendTempMessage(channel, vcEmbed);
                }

                switch (i.customId) {
                    case 'loopToggle': await toggleLoop(player, channel); break;
                    case 'disableLoop': await disableLoop(player, channel); break;
                    case 'skipTrack': player.stop(); break;
                    case 'stopTrack': player.stop(); player.destroy(); break;
                    case 'pauseTrack': player.pause(true); break;
                    case 'resumeTrack': player.pause(false); break;
                    case 'volumeUp': player.setVolume(Math.min(player.volume + 10, 100)); break;
                    case 'volumeDown': player.setVolume(Math.max(player.volume - 10, 10)); break;
                    case 'clearQueue': 
                        player.queue.clear(); 
                        sendTempMessage(channel, new EmbedBuilder().setColor(config.embedColor).setTitle("🗑️ **Queue has been cleared!**")); 
                        break;
                    case 'showQueue':
                        const qMsg = player.queue.length > 0 
                            ? `🎵 **Now Playing:**\n[${player.current.info.title}](${player.current.info.uri})\n\n📜 **Queue:**\n${player.queue.slice(0, 10).map((t, idx) => `${idx + 1}. [${t.info.title}](${t.info.uri})`).join('\n')}${player.queue.length > 10 ? '\n*...and more*' : ''}`
                            : "The queue is empty.";
                        sendTempMessage(channel, new EmbedBuilder().setColor(config.embedColor).setTitle("📜 **Current Queue**").setDescription(qMsg));
                        break;
                }
            });

        } catch (err) {
            console.error("[Player Error] Failed to build music card:", err);
        }
    });

    client.riffy.on("trackStart", async (player, track) => {
        // Initialize history array if it doesn't exist
        if (!player.history) player.history = [];
    });

    client.riffy.on("trackEnd", async (player, track) => {
        // Save the finished track to history (keep the last 50 songs)
        if (!player.history) player.history = [];
        if (track) {
            player.history.push(track);
            if (player.history.length > 50) player.history.shift();
        }
        
        await disableControls(client, player);
    });

    client.riffy.on("playerDisconnect", async (player) => disableControls(client, player));
    client.riffy.on("queueEnd", async (player) => {
        await disableControls(client, player);
        
        if (player.is247) {
            return; // Stay in the voice channel, do nothing!
        }

        if (player.autoplayEnabled) {
            player.autoplay(player).catch(err => {
                if (!err.message.includes("Queue is empty")) console.error("[Autoplay Error]:", err.message);
            });
        } else {
            // Neither are on, disconnect normally
            player.destroy();
            const channel = client.channels.cache.get(player.textChannel);
            if (channel) {
                channel.send({ embeds: [new EmbedBuilder().setColor(config.embedColor).setDescription('**Queue ended! Disconnecting Bot!**')] });
            }
        }
    });

    // ==========================================
    // 🛠️ HELPER FUNCTIONS
    // ==========================================
    async function disableControls(client, player) {
        const msgId = currentTrackMessages.get(player.guildId);
        if (!msgId) return;

        const channel = client.channels.cache.get(player.textChannel);
        if (channel) {
            const message = await channel.messages.fetch(msgId).catch(() => null);
            if (message) {
                await message.edit({ components: [createActionRow1(true), createActionRow2(true)] }).catch(() => null);
            }
        }
        currentTrackMessages.delete(player.guildId);
    }
}

// --- OUTSIDE THE FUNCTION (UTILITIES & BUILDERS) ---

function sendTempMessage(channel, embed) {
    channel.send({ embeds: [embed] }).then(msg => {
        setTimeout(() => msg.delete().catch(() => {}), config.embedTimeout * 1000);
    });
}

async function toggleLoop(player, channel) {
    player.setLoop(player.loop === "track" ? "queue" : "track");
    const msg = new EmbedBuilder().setColor(config.embedColor).setTitle(`🔁 **${player.loop === "queue" ? "Queue" : "Track"} loop activated!**`);
    sendTempMessage(channel, msg);
}

async function disableLoop(player, channel) {
    player.setLoop("none");
    const msg = new EmbedBuilder().setColor(config.embedColor).setTitle("❌ **Loop disabled!**");
    sendTempMessage(channel, msg);
}

function createActionRow1(disabled) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("loopToggle").setEmoji('🔁').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("disableLoop").setEmoji('❌').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("skipTrack").setEmoji('⏭️').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("showQueue").setEmoji('📜').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("clearQueue").setEmoji('🗑️').setStyle(ButtonStyle.Secondary).setDisabled(disabled)
    );
}

function createActionRow2(disabled) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("stopTrack").setEmoji('⏹️').setStyle(ButtonStyle.Danger).setDisabled(disabled),
        new ButtonBuilder().setCustomId("pauseTrack").setEmoji('⏸️').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("resumeTrack").setEmoji('▶️').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("volumeUp").setEmoji('🔊').setStyle(ButtonStyle.Secondary).setDisabled(disabled),
        new ButtonBuilder().setCustomId("volumeDown").setEmoji('🔉').setStyle(ButtonStyle.Secondary).setDisabled(disabled)
    );
}

module.exports = { initializePlayer };