const { resolveMusic, sourceOption, createResolvedPlayer } = require('../../util/musicSearch');
const { themeReplies } = require('../../util/commandStyle');
/*
╔════════════════════════════════════════════════════════════════════════╗
║  ## Created by LowTideCoder!                                           ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// /search <query> — resolves the query, shows the top 5 hits in a select
// menu, and queues whichever the caller picks. Menu expires after 30s.

const {
  escapeMarkdown,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ApplicationCommandOptionType,
  MessageFlags,
  PermissionFlagsBits,
} = require('discord.js');
const { clock } = require('../../util/musicCard');
const config = require('../../config.js');

module.exports = {
  name: 'search',
  description: 'Search for a song and pick from the top 5 results',
  permissions: PermissionFlagsBits.SendMessages,
  options: [
    {
      name: 'query',
      description: 'Song name to search for',
      // Was a raw `3`; use the enum so it's clear and version-safe
      type: ApplicationCommandOptionType.String,
      required: true,
    },
    sourceOption,
  ],

  run: async (client, interaction, recovery) => {
    const query = recovery?.query || interaction.options.getString('query');
    if (!interaction.member.voice.channelId) {
      return await interaction.reply({
        content: '❌ You need to be in a voice channel.',
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply(recovery ? { flags: MessageFlags.Ephemeral } : {});
    const initialPlayer = client.riffy.players.get(interaction.guildId);
    const resolve = await resolveMusic(client.riffy, query, interaction.user.id,
      recovery ? 'scsearch' : interaction.options.getString('source'),
      { preferredNode: initialPlayer?.node || recovery?.node });
    const candidates = resolve?.tracks || [];

    if (!candidates.length) {
      return await interaction.editReply({
        content: recovery
          ? '❌ No SoundCloud matches on this node. Try a direct track link with /play.'
          : resolve?.searchError || '❌ No results found.',
      });
    }

    // Take the top 5
    const results = candidates.slice(0, 5);

    const embed = new EmbedBuilder()
      .setColor(config.embedColor)
      .setAuthor({ name: '🔍 Search Results', iconURL: client.user.displayAvatarURL() })
      .setDescription('Choose a track below to add it to your queue.')
      .addFields(
        results.map(({ info }, i) => {
          const title = escapeMarkdown(String(info.title || 'Untitled').slice(0, 94));
          const artist = escapeMarkdown(String(info.author || 'Unknown artist').slice(0, 90));
          const duration = info.isStream ? 'LIVE' : info.length ? clock(info.length) : '—';
          const link = /^https?:\/\/[^\s<>]{1,470}$/.test(info.uri)
            ? '  ·  [Open track ↗](' + info.uri.replaceAll('(', '%28').replaceAll(')', '%29') + ')'
            : '';
          return {
            name: '0' + (i + 1) + '   ' + title,
            value: artist + '  ·  `' + duration + '`' + link,
          };
        }),
      )
      .setFooter({ text: 'Selection closes in 30 seconds' });

    const menu = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('select_track')
        .setPlaceholder('Choose a track to play')
        .addOptions(
          results.map((t, i) => ({
            label: String(t.info.title || 'Untitled').slice(0, 80),
            description: `By ${t.info.author}`.substring(0, 50),
            value: i.toString(),
          })),
        ),
    );

    const msg = await interaction.editReply({ embeds: [embed], components: [menu] });

    // 30-second selection window
    const collector = msg.createMessageComponentCollector({ time: 30000 });

    collector.on('end', async (_, reason) => {
      if (reason !== 'time') return;
      menu.components[0].setDisabled(true).setPlaceholder('Expired · use /search again');
      embed.setFooter({ text: 'Selection closed' });
      await interaction.editReply({ embeds: [embed], components: [menu] }).catch(() => {});
    });
    collector.on('collect', async (i) => {
      themeReplies(i, client.user.displayAvatarURL(), 'search');
      // Only the original caller can pick
      if (i.user.id !== interaction.user.id) {
        return i.reply({ content: '❌ This menu is not for you.', flags: MessageFlags.Ephemeral });
      }

      try {
        const voice = i.member?.voice?.channelId;
        const existing = client.riffy.players.get(i.guildId);
        if (
          !voice ||
          (recovery && recovery.voice !== voice) ||
          (existing?.voiceChannel && existing.voiceChannel !== voice)
        )
          return await i.reply({
            content: '❌ Join the same voice channel as Cerberus.',
            flags: MessageFlags.Ephemeral,
          });
        collector.stop('selected');
        await i.deferUpdate();
        // Acknowledging the menu is asynchronous: the caller or the guild's
        // player may have moved while Discord was responding.
        const currentVoice = i.member?.voice?.channelId;
        const currentPlayer = client.riffy.players.get(i.guildId);
        if (
          currentVoice !== voice ||
          (currentPlayer?.voiceChannel && currentPlayer.voiceChannel !== voice)
        ) {
          return await i.editReply({
            content: '❌ Your voice channel or the Cerberus session changed. Join the same voice channel and use /search again.',
            embeds: [],
            components: [],
          });
        }
        const track = results[parseInt(i.values[0])];
        track.info.requester = interaction.user.id;

        const player = createResolvedPlayer(client.riffy, resolve.node, {
          guildId: interaction.guildId,
          voiceChannel: voice,
          textChannel: interaction.channelId,
          deaf: true,
        });

        if (!player) return await i.editReply({
          content: '❌ This music node or voice session changed. Please use /search again.',
          embeds: [], components: [],
        });
        player.queue.add(track);
        if (!player.playing && !player.paused) await player.play();

        await i.editReply({
          content: `✅ Added **${track.info.title}** to the queue.`,
          embeds: [],
          components: [],
        });
      } catch (error) {
        console.error('[Search Collector Error]:', error);
        await i.editReply({
          content: '❌ Failed to play the track. The music node might be offline.',
          embeds: [],
          components: [],
        });
      }
    });
  },
};
