// Cerberus Music • presentation only. Discord still handles permissions and delivery.
const { EmbedBuilder } = require('discord.js');
const installed = new WeakSet();
const { groups } = require('./commands');
function size(e) {
  return [
    e.author?.name,
    e.title,
    e.description,
    e.footer?.text,
    ...(e.fields || []).flatMap((f) => [f.name, f.value]),
  ].reduce((n, s) => n + (s?.length || 0), 0);
}

function style(input, command, avatar, category) {
  const payload = typeof input === 'string' ? { content: input } : input;
  if (
    !payload ||
    typeof payload !== 'object' ||
    payload.constructor?.name === 'MessagePayload' ||
    Number(payload.flags) & 32768 ||
    payload.poll
  )
    return input;
  let content = payload.content;
  let list = payload.embeds;
  if (!list?.length) {
    if (
      typeof content !== 'string' ||
      !content.trim() ||
      content.length > 4096 ||
      /@(everyone|here)|<@/.test(content)
    )
      return input;
    list = [{ description: content }];
    content = null;
  }
  const [section, colour] = groups[category] || ['Music', 0xaa83ff];
  const embeds = list.map((item) => {
    const data = item.toJSON ? item.toJSON() : item;
    if (data.image?.url === 'attachment://cerberus.png') return data;
    const failed = data.color === 0xff0000 || /^[❌⚠🔒]/u.test(data.description || '');
    const heading = data.author?.name || (failed ? 'Check this' : section);
    const author = { ...data.author, name: ('Cerberus  •  ' + heading).slice(0, 256) };
    if (avatar && !author.icon_url) author.icon_url = avatar;
    const footer = {
      ...data.footer,
      text: [
        command === 'controls' ? 'Player controls' : '/' + command,
        data.footer?.text || 'Made by LowTideCoder',
      ]
        .filter(Boolean)
        .join('  ·  ')
        .slice(0, 2048),
    };
    return { ...data, color: failed ? 0xff758f : colour, author, footer };
  });
  if (embeds.reduce((n, e) => n + size(e), 0) > 6000) return input;
  const result = { ...payload, embeds: embeds.map((data) => new EmbedBuilder(data)) };
  if (content !== payload.content) result.content = content;
  return result;
}

// Wrap only this interaction. Never patch the Discord client or its prototype.
function themeReplies(interaction, avatar, command = interaction.commandName) {
  if (installed.has(interaction)) return;
  installed.add(interaction);
  for (const key of ['reply', 'editReply', 'followUp', 'update']) {
    if (typeof interaction[key] !== 'function') continue;
    const original = interaction[key].bind(interaction);
    interaction[key] = (payload, ...args) => {
      let outgoing = payload;
      try {
        outgoing = style(payload, command, avatar, interaction.client?.commands?.get(command)?.category);
      } catch {
        /* Fall back to the original Discord payload. */
      }
      return original(outgoing, ...args);
    };
  }
}
module.exports = { themeReplies, style };
