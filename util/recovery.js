const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } = require('discord.js');
const { themeReplies } = require('./commandStyle');
const { footer } = require('./presentation');

function searchTerms(info) {
  const clean = (s) =>
    String(s || '')
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const title = clean(info.title)
    .replace(/\s*[[(]official (?:music video|audio|video)[\])]/gi, '')
    .trim();
  const artist = clean(info.author).replace(/\s*- Topic$/i, '');
  return (artist && !title.toLowerCase().includes(artist.toLowerCase()) ? artist + ' ' + title : title)
    .trim()
    .slice(0, 180);
}

async function notify(client, channel, player, track, embed, youtube) {
  const voice = player.voiceChannel,
    node = player.node;
  const query = searchTerms(track?.info || {});
  const search = client.commands?.get('search');
  const enabled = youtube && query && voice && node && search;
  const button = new ButtonBuilder()
    .setCustomId('cerberus:alternate')
    .setLabel('Search SoundCloud')
    .setStyle(ButtonStyle.Primary);
  const components = enabled ? [new ActionRowBuilder().addComponents(button)] : [];
  embed.setFooter({ text: footer() }).setTimestamp();
  if (enabled)
    embed.setDescription(
      '> YouTube could not stream this recording. Search SoundCloud for another version and choose what to play.',
    );
  const message = await channel.send({ embeds: [embed], components, allowedMentions: { parse: [] } });
  if (!enabled) return;
  const collector = message.createMessageComponentCollector({
    time: 90000,
    filter: (i) => i.customId === 'cerberus:alternate',
  });
  collector.on('collect', async (i) => {
    try {
      if (i.member?.voice?.channelId !== voice)
        return await i.reply({
          content: 'Join the original voice channel to choose a recording.',
          flags: MessageFlags.Ephemeral,
        });
      collector.stop('requested');
      themeReplies(i, client.user.displayAvatarURL(), 'search');
      await search.run(client, i, { query, node, voice });
    } catch {
      const msg = { content: '❌ SoundCloud search failed. Try a direct SoundCloud link with /play.' };
      if (i.deferred || i.replied) await i.editReply(msg).catch(() => {});
      else await i.reply({ ...msg, flags: MessageFlags.Ephemeral }).catch(() => {});
    }
  });
  collector.on('end', () => message.edit({ components: [] }).catch(() => {}));
}
module.exports = { notify, searchTerms };
