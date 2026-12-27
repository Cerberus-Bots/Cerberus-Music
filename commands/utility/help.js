// Made by LowTideCoder
const {
  EmbedBuilder,
  PermissionFlagsBits,
  ApplicationCommandOptionType,
  MessageFlags,
} = require('discord.js');
const { menu, links } = require('../../util/presentation');
const { palette } = require('../../util/brand');
module.exports = {
  name: 'help',
  description: 'Browse music commands or look up a command and its options.',
  permissions: PermissionFlagsBits.SendMessages,
  options: [
    {
      type: ApplicationCommandOptionType.String,
      name: 'command',
      description: 'For example, play or playlist save',
      required: false,
    },
  ],
  async run(client, i) {
    const query = i.options.getString('command')?.trim().toLowerCase().replace(/^\//, '');
    const embed = new EmbedBuilder().setColor(palette.utility).setThumbnail(client.user.displayAvatarURL());
    if (!query) {
      embed
        .setTitle('Welcome to Cerberus Music!')
        .setDescription(
          'Your music companion on Discord. Join a voice channel and start with `/play`.\nUse `/help command:play` for detailed instructions.',
        )
        .addFields(...menu(client));
    } else {
      const [name, sub, ...rest] = query.split(/\s+/);
      const cmd = client.commands.get(name);
      const item = cmd?.options?.find(
        (o) => o.type === ApplicationCommandOptionType.Subcommand && o.name === sub,
      );
      if (!cmd || (sub && !item) || rest.length)
        return i.reply({
          content: '❌ Command not found. Use /help to see the full menu.',
          flags: MessageFlags.Ephemeral,
        });
      embed.setTitle('/' + query).setDescription('> ' + (item || cmd).description);
      for (const o of (item || cmd).options || []) {
        const extra = o.choices?.map((c) => c.name).join(' • ');
        embed.addFields({
          name:
            o.type === ApplicationCommandOptionType.Subcommand
              ? '/' + name + ' ' + o.name
              : o.name + (o.required ? ' · required' : ' · optional'),
          value: ('> ' + o.description + (extra ? '\n> ' + extra : '')).slice(0, 1024),
        });
      }
      embed.addFields(links(client));
    }
    return i.reply({ embeds: [embed] });
  },
};
