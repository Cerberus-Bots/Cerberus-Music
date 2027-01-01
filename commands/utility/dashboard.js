const { MessageFlags, PermissionFlagsBits } = require('discord.js');

module.exports = {
  name: 'dashboard',
  description: 'Get a private pairing code for the web dashboard',
  permissions: PermissionFlagsBits.SendMessages,
  async run(client, interaction) {
    const web = client.musicDashboard;
    const code = web?.pair(interaction.guildId, interaction.user.id);
    let content = 'Web dashboard is disabled on this host. Use `/queue` or `/np` in Discord.';
    if (web) {
      content = code
        ? 'Open ' + web.origin + ' and enter this private code within 90 seconds. Never share it.\n`' + code + '`'
        : 'Join my voice channel and start playback with `/play` before pairing.';
    }
    return interaction.reply({ content, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
  },
};
