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

const { resolveMusic, sourceOption } = require('../../util/musicSearch');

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

  run: async (client, interaction) => {
    const query = interaction.options.getString('query').trim();
    const source = interaction.options.getString('source');
    if (!interaction.member.voice.channelId) {
      return await interaction.reply({
        content: '❌ You need to be in a voice channel.',
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply();
    if (source && /^https?:\/\//i.test(query)) {
      return interaction.editReply({ content: 'Leave the source blank when sending a link.' });
    }
    const resolve = await resolveMusic(client.riffy, query, interaction.user.id, source);

    if (!resolve || !resolve.tracks.length) {
      return await interaction.editReply({ content: resolve?.searchError || '❌ No results found.' });
    }

    // Take the top 5
    const results = resolve.tracks.slice(0, 5);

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
        collector.stop('selected');
        const track = results[parseInt(i.values[0])];
        track.info.requester = interaction.user.id;

        const player = client.riffy.createConnection({
          guildId: interaction.guildId,
          voiceChannel: interaction.member.voice.channelId,
          textChannel: interaction.channelId,
          deaf: true,
        });

        player.queue.add(track);
        if (!player.playing && !player.paused) player.play();

        await i.update({
          content: `✅ Added **${track.info.title}** to the queue.`,
          embeds: [],
          components: [],
        });
      } catch (error) {
        console.error('[Search Collector Error]:', error);
        await i.update({
          content: '❌ Failed to play the track. The music node might be offline.',
          embeds: [],
          components: [],
        });
      }
    });
  },
};
