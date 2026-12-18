// Made by LowTideCoder
const {
  EmbedBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ApplicationCommandOptionType,
} = require('discord.js');
const { groups, inviteURL } = require('../../util/commands.js');
module.exports = {
  name: 'help',
  description: 'Browse Cerberus commands by category or look up a single command.',
  permissions: PermissionFlagsBits.SendMessages,
  options: [
    {
      type: ApplicationCommandOptionType.String,
      name: 'command',
      description: 'Command name, for example play or /queue',
      required: false,
    },
  ],
  async run(client, interaction) {
    const query = interaction.options.getString('command')?.trim().toLowerCase().replace(/^\//, '');
    const embed = new EmbedBuilder()
      .setThumbnail(client.user.displayAvatarURL())
      .setFooter({ text: 'Made by LowTideCoder' });
    if (query) {
      const cmd = client.commands.get(query);
      if (!cmd)
        return interaction.reply({
          content: '❌ Command not found. Use /help to browse the full list.',
          ephemeral: true,
        });
      embed.setTitle('/' + cmd.name).setDescription(cmd.description);
      for (const option of cmd.options || []) {
        const choices = option.choices?.map((choice) => choice.name).join(', ');
        embed.addFields({
          name: option.name + (option.required ? ' · required' : ''),
          value: (option.description + (choices ? '\n' + choices : '')).slice(0, 1024),
        });
      }
    } else {
      embed
        .setTitle('Explore Cerberus')
        .setDescription(
          'Join a voice channel and use **/play** to start listening. Try **/help command:play** for options.',
        );
      for (const [group, [label]] of Object.entries(groups)) {
        const list = client.commands.filter((c) => c.category === group).map((c) => '`/' + c.name + '`');
        if (list.length)
          embed.addFields({
            name:
              { playback: '🎵 ', queue: '💿 ', audio: '🎛️ ', utility: '⚙️ ' }[group] +
              label +
              '   ·   ' +
              list.length,
            value: list.join('  '),
            inline: true,
          });
      }
      embed.addFields({
        name: '🌐 Community',
        value:
          client.guilds.cache.size.toLocaleString() +
          ' servers  ·  ' +
          client.guilds.cache.reduce((n, g) => n + g.memberCount, 0).toLocaleString() +
          ' members',
      });
    }
    const links = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Invite Cerberus')
        .setStyle(ButtonStyle.Link)
        .setURL(inviteURL(client.user.id)),
    );
    const support = client.config?.SupportServer;
    if (/^https:\/\//.test(support))
      links.addComponents(
        new ButtonBuilder().setLabel('Support').setStyle(ButtonStyle.Link).setURL(support),
      );
    return interaction.reply({ embeds: [embed], components: [links] });
  },
};
