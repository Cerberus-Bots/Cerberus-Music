/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                           ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// ==========================================
// 📦 IMPORTS
// ==========================================
const { notify } = require('./util/recovery');
const { installPlaybackRecovery } = require('./util/playbackRecovery');
const { noteNodeFailure } = require('./util/nodeHealth');
const { saveRecentHistory } = require('./util/recentHistory');
const { Riffy } = require('riffy');
const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { queueCard } = require('./util/queueCard');
const { musicCard } = require('./util/musicCard');
const { style } = require('./util/commandStyle');
const { palette } = require('./util/brand');
const { footer } = require('./util/presentation');
const config = require('./config.js');

// ==========================================
// 🎵 PLAYER INITIALIZER
// ==========================================
// Called once from bot.js. Creates client.riffy (the Lavalink manager) and
// wires up all player/track/node events.
function initializePlayer(client) {
  // Maps guildId -> messageId of the current "Now Playing" message.
  // Used to disable the control buttons when a track ends.
  const currentTrackMessages = new Map();
  const lastArchivedTrack = new WeakMap();
  function rememberTrack(player, track) {
    if (!track || lastArchivedTrack.get(player) === track) return;
    player.history ||= [];
    player.history.push(track);
    lastArchivedTrack.set(player, track);
    if (player.history.length > 50) player.history.shift();
  }

  // Convert the config node shape into what Riffy expects
  const nodes = config.nodes.map((node) => ({
    name: node.name,
    host: node.host,
    port: node.port,
    password: node.password,
    secure: node.secure,
    reconnectTimeout: 5000,
    reconnectTries: Infinity,
  }));

  // Create the Riffy manager and attach it as client.riffy
  client.riffy = new Riffy(client, nodes, {
    // Forward raw gateway packets (voice state/server updates) to Riffy
    send: (payload) => {
      const guild = client.guilds.cache.get(payload.d.guild_id);
      if (guild) guild.shard.send(payload);
    },
    defaultSearchPlatform: 'scsearch', // search source when the user didn't give a URL
    restVersion: 'v4', // Lavalink REST API version
  });

  client.riffy.on('playerCreate', installPlaybackRecovery);
  client.riffy.on('socketClosed', (player, payload) => {
    console.warn('[Voice connection closed] node:', player.node?.name, 'code:', payload?.code);
  });

  // ==========================================
  // 🟢 NODE EVENTS
  // ==========================================
  client.riffy.on('nodeConnect', (node) => console.log(`[Lavalink] Node "${node.name}" connected.`));

  client.riffy.on('nodeDisconnect', (node) => noteNodeFailure(node));
  client.riffy.on('nodeError', (node, error) => {
    // Riffy sometimes emits non-fatal "segment" notices as errors — ignore them
    if (
      error &&
      error.message &&
      (error.message.includes('SegmentsLoaded') || error.message.includes('SegmentSkipped'))
    )
      return;

    noteNodeFailure(node);
    const nodeName = node && node.name ? node.name : 'Unknown';
    console.error(`[Lavalink Error] Node "${nodeName}": ${error.message}`);
  });

  // Playback recovery reports trackError only after skipping an unrecoverable track.
  const lastNotice = new WeakMap();
  client.riffy.on('trackError', (player, track, payload) => {
    console.error(
      `[Track Error] ${track?.info?.title} — ${payload?.exception?.message || payload?.exception?.cause || 'unknown'}`,
    );
    console.log(
      `[Player State] connected: ${player.connected}, playing: ${player.playing}, node: ${player.node?.name}, current: ${player.current?.info?.title}`,
    );
    const channel = client.channels.cache.get(player.textChannel);
    if (!channel?.send || Date.now() - (lastNotice.get(player) || 0) < 15000) return;
    lastNotice.set(player, Date.now());
    const youtube =
      /youtube/i.test(track?.info?.sourceName || '') ||
      /yts\.version/i.test(payload?.exception?.message || '');
    const notice = new EmbedBuilder()
      .setColor(palette.error)
      .setAuthor({ name: youtube ? 'YouTube audio unavailable' : 'Playback failed' })
      .setTitle(String(track?.info?.title || 'Unknown track').slice(0, 200))
      .setDescription(
        youtube
          ? 'The music node could not load this video. Try **/play** with the song name and **source → SoundCloud**, or paste a SoundCloud track link.'
          : 'Cerberus skipped this track after a playback failure. Try another recording or source.',
      )
      .setFooter({ text: footer() });
    notify(client, channel, player, track, notice, youtube).catch((error) =>
      console.warn('[Playback notice]', error.message),
    );
  });

  // ==========================================
  // 🎵 TRACK START — build & send "Now Playing" card
  // ==========================================
  client.riffy.on('trackStart', async (player, track) => {
    const channel = client.channels.cache.get(player.textChannel);
    if (!channel) return;

    try {
      const card = await musicCard(player, track);
      if (
        !player.current ||
        (track.info.identifier && player.current.info?.identifier !== track.info.identifier)
      )
        return;
      const message = await channel.send({
        ...card,
        components: [createActionRow1(false), createActionRow2(false)],
      });

      // Remember this message so we can disable buttons on trackEnd
      currentTrackMessages.set(player.guildId, message.id);

      // ==========================================
      // 🔘 BUTTON COLLECTOR
      // ==========================================
      const collector = message.createMessageComponentCollector({
        filter: (i) =>
          [
            'loopToggle',
            'skipTrack',
            'disableLoop',
            'showQueue',
            'clearQueue',
            'stopTrack',
            'pauseTrack',
            'resumeTrack',
            'volumeUp',
            'volumeDown',
          ].includes(i.customId),
      });

      collector.on('collect', async (i) => {
        try { await i.deferUpdate(); } catch { return; }
        if (client.riffy.players.get(player.guildId) !== player ||
            currentTrackMessages.get(player.guildId) !== message.id ||
            player.current !== track) return;

        // Users must be in the same voice channel as the bot
        if (!i.member?.voice?.channel || i.member.voice.channel.id !== player.voiceChannel) {
          const vcEmbed = new EmbedBuilder()
            .setColor(palette.mint)
            .setDescription('🔒 **You need to be in the same voice channel to use controls!**');
          return sendTempMessage(channel, vcEmbed);
        }

        switch (i.customId) {
          case 'loopToggle':
            await toggleLoop(player, channel);
            break;
          case 'disableLoop':
            await disableLoop(player, channel);
            break;
          case 'skipTrack':
            player.stop();
            break;
          case 'stopTrack':
            player.stop();
            player.destroy();
            break;
          case 'pauseTrack':
            player.pause(true);
            break;
          case 'resumeTrack':
            player.pause(false);
            break;
          case 'volumeUp':
            player.setVolume(Math.min(player.volume + 10, 100));
            break;
          case 'volumeDown':
            player.setVolume(Math.max(player.volume - 10, 100));
            break;
          case 'clearQueue':
            player.queue.clear();
            sendTempMessage(
              channel,
              new EmbedBuilder().setColor(palette.mint).setTitle('🗑️ **Queue has been cleared!**'),
            );
            break;
          case 'showQueue':
            // Show current track + first 10 queued tracks
            if (player.current) sendTempMessage(channel, queueCard(player));
            break;
        }
      });
    } catch (err) {
      console.error('[Player Error] Failed to build music card:', err);
    }
  });

  // ==========================================
  // 🗂️ SECOND trackStart LISTENER — mark a new playback occurrence
  // ==========================================
  client.riffy.on('trackStart', (player) => {
    lastArchivedTrack.delete(player); // A replay of the same track is a new occurrence.
  });

  // ==========================================
  // 🛑 TRACK END — save to history + disable buttons
  // ==========================================
  client.riffy.on('trackEnd', async (player, track) => {
    rememberTrack(player, track);
    await disableControls(client, player);
  });

  // ==========================================
  // 🔌 PLAYER DISCONNECT
  // ==========================================
  client.riffy.on('playerDisconnect', async (player) => disableControls(client, player));

  // ==========================================
  // 📭 QUEUE END — decide what to do next
  // ==========================================
  client.riffy.on('queueEnd', async (player) => {
    const endingTrack = player.current;
    // Riffy emits queueEnd instead of trackEnd on the last track and sets previous first.
    rememberTrack(player, player.previous);
    await disableControls(client, player);

    // Discord edits can finish after a new request has started.
    if (client.riffy.players.get(player.guildId) !== player ||
        player.current !== endingTrack || player.playing || player.queue.length) return;
    if (player.autoplayEnabled) {
      // Autoplay: ask Riffy to queue related tracks
      player.autoplay(player).catch((err) => {
        if (!err.message.includes('Queue is empty')) console.error('[Autoplay Error]:', err.message);
      });
    } else {
      if (player.is247) return;
      // Neither mode on → preserve history, disconnect and notify
      saveRecentHistory(client, player);
      player.destroy();
      const channel = client.channels.cache.get(player.textChannel);
      if (channel) {
        channel.send({
          embeds: [
            new EmbedBuilder()
              .setColor(palette.mint)
              .setDescription('Queue finished. Use `/play` to start a new session.')
              .setAuthor({ name: 'Cerberus Music   /   Session complete' })
              .setFooter({ text: footer() }),
          ],
        });
      }
    }
  });

  // ==========================================
  // 🛠️ HELPER — disable the Now Playing buttons
  // ==========================================
  async function disableControls(client, player) {
    const msgId = currentTrackMessages.get(player.guildId);
    if (!msgId) return;
    currentTrackMessages.delete(player.guildId);

    const channel = client.channels.cache.get(player.textChannel);
    if (channel) {
      const message = await channel.messages.fetch(msgId).catch(() => null);
      if (message) {
        await message
          .edit({
            components: [createActionRow1(true), createActionRow2(true)],
          })
          .catch(() => null);
      }
    }
  }
}

// ==========================================
// 🧰 UTILITIES (module-scope helpers)
// ==========================================

function sendTempMessage(channel, embed) {
  channel.send(style({ embeds: [embed] }, 'controls')).then((msg) => {
    setTimeout(() => msg.delete().catch(() => {}), config.embedTimeout * 1000);
  });
}

async function toggleLoop(player, channel) {
  player.setLoop(player.loop === 'track' ? 'queue' : 'track');
  const msg = new EmbedBuilder()
    .setColor(palette.mint)
    .setTitle(`🔁 **${player.loop === 'queue' ? 'Queue' : 'Track'} loop activated!**`);
  sendTempMessage(channel, msg);
}

async function disableLoop(player, channel) {
  player.setLoop('none');
  const msg = new EmbedBuilder().setColor(palette.mint).setTitle('❌ **Loop disabled!**');
  sendTempMessage(channel, msg);
}

function createActionRow1(disabled) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('loopToggle')
      .setLabel('Loop')
      .setEmoji('🔁')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId('disableLoop')
      .setLabel('Off')
      .setEmoji('❌')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId('skipTrack')
      .setLabel('Skip')
      .setEmoji('⏭️')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId('showQueue')
      .setLabel('Queue')
      .setEmoji('📜')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId('clearQueue')
      .setLabel('Clear')
      .setEmoji('🗑️')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
  );
}

function createActionRow2(disabled) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('stopTrack')
      .setLabel('Stop')
      .setEmoji('⏹️')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId('pauseTrack')
      .setLabel('Pause')
      .setEmoji('⏸️')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId('resumeTrack')
      .setLabel('Play')
      .setEmoji('▶️')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId('volumeUp')
      .setLabel('Vol +')
      .setEmoji('🔊')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId('volumeDown')
      .setLabel('Vol −')
      .setEmoji('🔉')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
  );
}

module.exports = { initializePlayer };
