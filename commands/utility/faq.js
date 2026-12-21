// Made by LowTideCoder
const { ApplicationCommandOptionType, EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');

const choices = Object.freeze([
  { name: 'Playing your first song', value: 'music-playback' },
  { name: 'Managing the queue', value: 'music-queue' },
  { name: 'Self-hosting with Lavalink', value: 'music-lavalink' },
]);
const fallback = 'The online FAQ is unavailable. Use `/help` or check the [Cerberus Music guide](https://github.com/LowTideCoder/Cerberus-Music#readme).';
const allowedMentions = { parse: [] };

module.exports = {
  name: 'faq',
  description: 'Look up a public Cerberus Music FAQ topic (optional Veyra connection).',
  permissions: PermissionFlagsBits.SendMessages,
  options: [
    {
      type: ApplicationCommandOptionType.String,
      name: 'topic',
      description: 'Choose a public FAQ question; no Discord or playback data is sent',
      required: true,
      choices,
    },
  ],
  async run(_client, interaction) {
    const origin = process.env.VEYRA_SUPPORT_ORIGIN?.trim();
    const topic = interaction.options.getString('topic', true);
    const selected = choices.find((choice) => choice.value === topic);
    if (!origin || !selected) {
      return interaction.reply({
        content: fallback,
        flags: MessageFlags.Ephemeral,
        allowedMentions,
      });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    let answer;
    try {
      // Only the chosen public topic is given to the client. Never pass the interaction or player.
      const { createSupportClient, SUPPORT_TOPICS } = require('@lowtidecoder/veyra-support');
      if (Object.hasOwn(SUPPORT_TOPICS, selected.value)) {
        answer = await createSupportClient({ origin }).lookup(selected.value);
      }
    } catch {
      // Missing SDK or invalid operator configuration should not break any other command.
    }

    if (!answer) return interaction.editReply({ content: fallback, allowedMentions });
    const embed = new EmbedBuilder().setTitle(selected.name).setDescription(answer.answer);
    if (answer.sources.length) {
      embed.addFields({
        name: 'Sources',
        value: answer.sources.map((url, index) => `[Cerberus Music guide ${index + 1}](${url})`).join('\n'),
      });
    }
    return interaction.editReply({ embeds: [embed], allowedMentions });
  },
};
