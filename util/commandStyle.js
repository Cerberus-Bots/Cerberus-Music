const website = require('./website');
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

const { footer, nextActions } = require('./presentation');
const headings = {
  restart: '⏮️ Track restarted',
  history: '🕘 Recently played',
  find: '🔎 Queue matches',
  swap: '🔀 Positions swapped',
  play: '🎵 Added to queue',
  search: '🔎 Search results',
  pause: '⏸️ Playback paused',
  resume: '▶️ Playback resumed',
  skip: '⏭️ Track skipped',
  stop: '⏹️ Session ended',
  seek: '🎯 Position updated',
  replay: '⏮️ Playing again',
  forward: '⏩ Moved forward',
  backward: '⏪ Rewound',
  queue: '🎧 Listening queue',
  shuffle: '🔀 Queue shuffled',
  remove: '➖ Track removed',
  clearqueue: '🧹 Queue cleared',
  skipto: '⏭️ Jumped ahead',
  bump: '⬆️ First in line',
  move: '↕️ Track moved',
  removedupes: '✨ Duplicates removed',
  leavecleanup: '🧹 Queue cleaned',
  playlist: '💿 Your playlists',
  volume: '🔊 Volume adjusted',
  np: '🎶 Now playing',
  grab: '💌 Track saved',
  lyrics: '🎙️ Lyrics',
  autoplay: '♾️ Autoplay',
  loop: '🔁 Repeat mode',
  filter: '🎛️ Sound profile',
  247: '🌙 24/7 mode',
  movebot: '🔀 Voice channel changed',
  forcefix: '🛠️ Player restarted',
  ping: '📡 System status',
  help: '📖 Command guide',
  faq: '📚 Public help topics',
  uptime: '⏱️ Bot uptime',
  invite: '✨ Add Cerberus',
  join: '🎧 Connected',
  leave: '👋 Disconnected',
  controls: '🎛️ Player controls',
};

function problem(text) {
  if (/no active player|nothing is playing|no song|no music|not playing/i.test(text))
    return ['Nothing playing', 'Join a voice channel and start a track with `/play`.'];
  if (/voice channel/i.test(text)) return ['Voice channel required', ''];
  if (/no results|no matches/i.test(text))
    return ['No matches', 'Try a song title and artist, or paste a direct track link.'];
  if (/node|lavalink/i.test(text))
    return ['Audio unavailable', 'Try a different source or check `/ping`.'];
  return ['Couldn’t complete this request', ''];
}

function decorate(data, command, avatar, category) {
  if (data.image?.url === 'attachment://cerberus.png') return data;
  const [section, colour] = groups[category] || ['Music', 0xaa83ff];
  const body = data.description || '';
  const failed =
    data.color === 0xff0000 ||
    /^[❌⚠🔒]/u.test(body) ||
    /^(No SoundCloud match|Send a link without choosing)/.test(body);
  const [issue, hint] = failed ? problem(body) : [];
  const author = { url: website, name: 'CERBERUS MUSIC   /   ' + section.toUpperCase() };
  const icon = avatar || data.author?.icon_url;
  if (icon) author.icon_url = icon;
  let heading = headings[command] || data.author?.name || section;
  if (command === 'playlist' && !data.title) {
    const action = body.match(/Saved|Loaded|Deleted/);
    if (action) heading = '💿 Playlist ' + action[0].toLowerCase();
  }
  if (command === 'play' && data.author?.name?.includes('Playlist')) heading = '💿 Playlist queued';
  if (command === 'search' && body.includes('Added **')) heading = '🎵 Added to queue';
  if (failed) heading = '⚠️ ' + issue;
  const formatted = {
    ...data,
    author,
    color: failed ? 0xff758f : colour,
    title: data.title || heading,
    footer: {
      ...data.footer,
      text: [
        command === 'controls' ? 'Controls' : '/' + command,
        data.footer?.text || 'Made by LowTideCoder',
      ]
        .join('   •   ')
        .slice(0, 2048),
    },
  };
  if (data.title && !failed) formatted.author.name = 'Cerberus Music   /   ' + heading;
  if (body && command !== 'lyrics') {
    const clean = body.replace(/^(?:✅|❌|⚠️?|🧹)\s*/u, '');
    if (clean) formatted.description = clean;
  }
  if (failed && hint && body.length < 3900)
    formatted.description = (formatted.description || '') + '\n\n> ' + hint;
  if (!failed && command === 'stop')
    formatted.description = 'Playback stopped and the queue was cleared. Use `/play` to start again.';
  if (!failed && command === 'invite')
    formatted.description =
      'Choose your server, confirm the permissions, then join voice chat and use `/play`.';
  if (!failed && command === 'seek' && body) formatted.description = body.replace(/^Seeked /, 'Moved ');
  formatted.timestamp = data.timestamp || new Date().toISOString();
  formatted.footer.text = footer(data.footer?.text);
  if (command === 'help' && !failed) {
    formatted.author.name = 'Cerberus Music Help Menu';
    return formatted;
  }
  if (!failed && command === 'queue' && !data.title) formatted.title = '🎧 Listening queue';
  if (
    formatted.description &&
    command !== 'lyrics' &&
    !formatted.description.includes('> ') &&
    formatted.description.length < 1800
  ) {
    formatted.description = formatted.description
      .split('\n')
      .map((line) => (line ? '> ' + line : line))
      .join('\n');
  }
  const fields = [...(formatted.fields || [])];
  if (fields.length < 25 && command !== 'controls' && !['queue', 'lyrics', 'search'].includes(command)) {
    fields.push({
      name: failed ? '💡 Try next' : '🎛️ Related commands',
      value: failed ? '> `/help` • `/ping`' : nextActions(command, category),
    });
  }
  if (fields.length) formatted.fields = fields;
  return formatted;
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
  const embeds = list.map((item) =>
    decorate(item.toJSON ? item.toJSON() : item, command, avatar, category),
  );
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
