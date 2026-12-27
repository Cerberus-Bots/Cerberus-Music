const website = require('./website');
// Made by LowTideCoder
const { version } = require('../package.json');
const { inviteURL } = require('./commands');
const sections = [
  ['🎵 Playback', 'play search pause resume skip stop seek replay forward backward restart history'],
  [
    '📜 Queue Management',
    'queue shuffle remove clearqueue skipto bump move removedupes leavecleanup find swap playlist',
  ],
  ['🎛️ Controls & Filters', 'volume np grab lyrics autoplay loop filter 247 movebot forcefix'],
  ['⚙️ Utility & Info', 'ping help faq uptime invite join leave dashboard'],
];
const shortcuts = {
  play: 'queue pause np',
  pause: 'resume queue',
  resume: 'pause skip',
  stop: 'play search',
  search: 'play queue',
  history: 'replay play',
  queue: 'find swap shuffle',
  playlist: 'queue play',
  find: 'bump move skipto',
  swap: 'queue move',
  volume: 'filter np',
  lyrics: 'np grab',
  grab: 'np lyrics',
  invite: 'help join',
  join: 'play search',
  leave: 'join play',
  dashboard: 'play queue help',
};
function footer(detail) {
  const extra =
    detail && !detail.includes('Made by LowTideCoder') ? detail.slice(0, 1900) + '  •  ' : '';
  return extra + 'Cerberus Music v' + version + '  •  Made by LowTideCoder';
}
function quote(names) {
  return '> ' + names.map((name) => '`/' + name + '`').join(' • ');
}
function nextActions(name, category) {
  const defaults = {
    playback: 'np queue restart',
    audio: 'volume filter loop',
    queue: 'queue find playlist',
    utility: 'help ping invite',
  };
  return quote((shortcuts[name] || defaults[category] || 'help').split(' ').filter((x) => x !== name));
}
function links(client) {
  const url = client.config?.SupportServer;
  const support =
    typeof url === 'string' && /^https:\/\/[^\s()]+$/.test(url) ? url : 'https://discord.gg/qW7cnFaWqY';
  return {
    name: '🔗 Links',
    value: '> [Website](' + website + ')  |  [Invite Me](' + inviteURL(client.user.id) + ')  |  [Support Server](' + support + ')',
  };
}
function menu(client) {
  const seen = new Set();
  const fields = sections
    .map(([name, group]) => {
      const lines = [],
        row = [];
      const flush = () => {
        if (row.length) lines.push(quote(row.splice(0)));
      };
      for (const key of group.split(' ')) {
        const command = client.commands.get(key);
        if (!command) continue;
        seen.add(key);
        if (key === 'playlist') {
          flush();
          lines.push(quote(command.options.map((option) => 'playlist ' + option.name)));
        } else if (key === 'filter') {
          flush();
          lines.push('> `/filter` — Nightcore, Bassboost, 8D, Karaoke and more');
        } else {
          row.push(key);
          if (row.length === 5) flush();
        }
      }
      flush();
      return { name, value: lines.join('\n') };
    })
    .filter((f) => f.value);
  const other = [...client.commands.keys()].filter((key) => !seen.has(key));
  if (other.length) fields.push({ name: '✨ More commands', value: quote(other) });
  const guilds = client.guilds.cache;
  const members = guilds.reduce((sum, g) => sum + (g.memberCount || 0), 0);
  fields.push(
    {
      name: '📊 Bot Stats',
      value:
        '> 🌐 **Servers:** ' +
        guilds.size.toLocaleString() +
        '\n> 👥 **Members:** ' +
        members.toLocaleString(),
    },
    links(client),
  );
  return fields;
}
module.exports = { menu, footer, nextActions, links };
