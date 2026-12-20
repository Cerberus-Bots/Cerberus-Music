// Offline checks. No Discord credentials, Lavalink nodes or live API calls.
const assert = require('node:assert/strict');
const Module = require('node:module');
const original = Module._load;
const { EventEmitter } = require('node:events');
const { PermissionFlagsBits } = require('discord.js');
const { loadCommands, groups, inviteURL } = require('../util/commands');
const { clock, musicCard } = require('../util/musicCard');
const { queueCard } = require('../util/queueCard');
const { execute } = require('../events/interactionCreate');
const { themeReplies } = require('../util/commandStyle');
const { createCanvas } = require('canvas');
async function main() {
  let commands, initializePlayer;
  try {
    Module._load = function (name, ...args) {
      if (name.endsWith('/config.js')) return { nodes: [], embedColor: 0xaa83ff };
      if (name === 'riffy') return { Riffy: EventEmitter };
      return original.call(this, name, ...args);
    };
    commands = loadCommands();
    ({ initializePlayer } = require('../player'));
  } finally {
    Module._load = original;
  }
  const names = [
    'dashboard',
    'play',
    'search',
    'pause',
    'resume',
    'skip',
    'stop',
    'seek',
    'replay',
    'forward',
    'backward',
    'queue',
    'shuffle',
    'remove',
    'clearqueue',
    'skipto',
    'bump',
    'move',
    'removedupes',
    'leavecleanup',
    'playlist',
    'volume',
    'np',
    'grab',
    'lyrics',
    'autoplay',
    'loop',
    'filter',
    '247',
    'movebot',
    'forcefix',
    'ping',
    'help',
    'uptime',
    'invite',
    'join',
    'leave',
  ];
  assert.deepEqual([...commands.keys()].sort(), names.sort());
  const avatar = 'https://example.com/icon.png';
  for (const [commandName, cmd] of commands) {
    assert.ok(groups[cmd.category]);
    const test = { commandName, client: { commands }, reply: (x) => x };
    themeReplies(test, avatar);
    const out = test.reply({ content: '✅ Done', flags: 64 });
    assert.equal(out.flags, 64);
    const json = out.embeds[0].toJSON();
    assert.ok(json.title && json.author.name.startsWith('CERBERUS'));
    assert.match(json.footer.text, /LowTideCoder/);
    assert.equal(test.reply({ components: [] }).embeds, undefined);
    assert.equal(out.embeds[0].toJSON().color, groups[cmd.category][1]);
    assert.equal(test.reply({ content: '❌ Error' }).embeds[0].toJSON().color, 0xff758f);
  }
  assert.equal(
    BigInt(new URL(inviteURL('1')).searchParams.get('permissions')) & PermissionFlagsBits.Administrator,
    0n,
  );
  const song = {
    info: { title: 'Midnight Pulse', author: 'Cerberus Music', length: 243000, sourceName: 'Spotify' },
  };
  const player = {
    current: song,
    volume: 65,
    loop: 'track',
    pause(value) {
      this.paused = value;
    },
    position: 96700,
    queue: Array(30).fill(song),
    guildId: 'g',
    textChannel: 'c',
  };
  const bot = {
    commands,
    user: { id: '123456789012345678', displayAvatarURL: () => avatar },
    guilds: { cache: new (require('discord.js').Collection)() },
    channels: { cache: new Map() },
  };
  initializePlayer(bot);
  bot.riffy.players = new Map([['g', player]]);
  let sent;
  bot.channels.cache.set('c', {
    send: async (data) => {
      sent = data;
      return { id: '123', createMessageComponentCollector: () => ({ on() {} }) };
    },
  });
  await bot.riffy.listeners('trackStart')[0](player, song);
  assert.equal(sent.components.flatMap((row) => row.toJSON().components).length, 10);
  assert.equal(sent.files.length, 1);
  assert.equal(clock(3781000), '1:03:01');
  assert.ok(queueCard(player).toJSON().description.includes('20 more'));
  for (const info of [{ isStream: true }, { title: 'a'.repeat(300), length: 0 }]) {
    const card = await musicCard({ position: 0 }, { info });
    assert.equal(card.files.length, 1);
    card.embeds[0].toJSON();
  }
  global.fetch = async () =>
    new Response(createCanvas(400, 200).toBuffer(), { headers: { 'content-type': 'image/png' } });
  song.info.thumbnail = Promise.resolve('https://i.ytimg.com/test.jpg');
  for (const [commandName, query] of [
    ['pause'],
    ['resume'],
    ['np'],
    ['grab'],
    ['help'],
    ['help', '/play'],
    ['invite'],
    ['queue'],
  ]) {
    let result, dm;
    const interaction = {
      client: bot,
      commandName,
      guildId: 'g',
      isChatInputCommand: () => true,
      options: { getString: () => query },
      deferReply: async () => {
        interaction.deferred = true;
      },
      reply: async (data) => (result = data),
      editReply: async (data) => (result = data),
      user: { send: async (data) => (dm = data), displayAvatarURL: () => avatar },
    };
    await execute(bot, interaction);
    const embed = result.embeds[0].toJSON();
    assert.notEqual(embed.color, 0xff758f);
    if (commandName === 'np') assert.equal(embed.fields.length, 3);
    if (commandName === 'np' || dm) assert.equal((dm || result).files.length, 1);
    if (commandName === 'help' && !query)
      for (const name of names) assert.ok(JSON.stringify(embed.fields).includes('/' + name));
    if (query) assert.equal(embed.title, '/play');
  }
  console.log('Passed registry, reply styling, permissions, help, queue, controls and card checks.');
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
