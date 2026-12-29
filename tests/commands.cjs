// Offline checks. No Discord credentials, Lavalink nodes or live API calls.
const assert = require('node:assert/strict');
const Module = require('node:module');
const original = Module._load;
const { EventEmitter } = require('node:events');
const { PermissionFlagsBits } = require('discord.js');
const { loadCommands, groups, inviteURL } = require('../util/commands');
const { palette, color } = require('../util/brand');
const { clock, musicCard } = require('../util/musicCard');
const { queueCard } = require('../util/queueCard');
const { execute } = require('../events/interactionCreate');
const { themeReplies } = require('../util/commandStyle');
const { Player, Queue } = require('riffy');
const { createCanvas, loadImage } = require('canvas');
async function main() {
  let commands, initializePlayer;
  try {
    Module._load = function (name, ...args) {
      if (name.endsWith('/config.js')) return { nodes: [], embedColor: 0xaa83ff };
      if (name === 'riffy') return { ...original.call(this, name, ...args), Riffy: EventEmitter };
      return original.call(this, name, ...args);
    };
    commands = loadCommands();
    ({ initializePlayer } = require('../player'));
  } finally {
    Module._load = original;
  }
  const names = [
    'restart',
    'history',
    'find',
    'swap',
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
    'dashboard',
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
    'faq',
    'uptime',
    'invite',
    'join',
    'leave',
  ];
  assert.deepEqual([...commands.keys()].sort(), names.sort());
  assert.equal(groups.playback[1], color(palette.mint));
  const avatar = 'https://example.com/icon.png';
  for (const [commandName, cmd] of commands) {
    assert.ok(groups[cmd.category]);
    const test = { commandName, client: { commands }, reply: (x) => x };
    themeReplies(test, avatar);
    const out = test.reply({ content: '✅ Done', flags: 64 });
    assert.equal(out.flags, 64);
    const json = out.embeds[0].toJSON();
    assert.ok(json.title && /^cerberus/i.test(json.author.name));
    assert.equal(json.author.url, 'https://cerberusmusic.org/');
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
  assert.equal(sent.embeds[0].toJSON().color, color(palette.mint));
  const image = await loadImage(sent.files[0].attachment);
  const preview = createCanvas(image.width, image.height);
  const ctx = preview.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(368, 36, 44, 44).data;
  let mintPixels = 0;
  for (let n = 0; n < pixels.length; n += 4)
    if (pixels[n + 1] > 180 && pixels[n + 2] > 100 && pixels[n + 3] > 180) mintPixels++;
  assert.ok(mintPixels > 10, 'The approved Cerberus PNG logo is visible in the card header.');
  assert.equal(clock(3781000), '1:03:01');
  assert.ok(queueCard(player).toJSON().description.includes('20 more'));
  assert.equal(queueCard(player).toJSON().color, color(palette.queue));
  assert.match(queueCard(player).toJSON().footer.text, /Cerberus Music v/);
  for (const info of [{ isStream: true }, { title: 'a'.repeat(300), length: 0 }]) {
    const card = await musicCard({ position: 0 }, { info });
    assert.equal(card.files.length, 1);
    assert.equal(card.embeds[0].toJSON().color, color(palette.mint));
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
  player.voiceChannel = 'v';
  player.history = [song];
  player.seek = (position) => {
    player.position = position;
  };
  const other = {
    info: { title: 'Another song', author: 'Maya', sourceName: 'soundcloud', length: 10000 },
  };
  player.queue = [song, other];
  const run = async (name, channelId = 'v') =>
    commands.get(name).run(bot, {
      guildId: 'g',
      member: { voice: { channelId } },
      reply: (p) => p,
      options: { getString: () => 'MAYA', getInteger: (key) => (key === 'first' ? 1 : 2) },
    });
  assert.match((await run('find')).embeds[0].data.description, /02.*Another song/);
  assert.match((await run('history')).embeds[0].data.description, /Midnight Pulse/);
  assert.equal((await run('swap', 'outside')).flags, 64);
  assert.equal(player.queue[0], song);
  await run('swap');
  assert.equal(player.queue[0], other);
  await run('restart');
  assert.equal(player.position, 0);
  const { notify } = require('../util/recovery');
  const buttons = new EventEmitter(),
    select = new EventEmitter();
  buttons.stop = select.stop = () => {};
  const channel = {
    send: async (payload) => {
      assert.equal(payload.components[0].toJSON().components[0].label, 'Search SoundCloud');
      return { createMessageComponentCollector: () => buttons };
    },
  };
  const node = (player.node = { name: 'Lava Host #1', connected: true, sessionId: 'fake', rest: { version: 'v4' } });
  bot.riffy.leastUsedNodes = [node];
  bot.riffy.initiated = true;
  const failed = {
    info: {
      title: 'Rod Wave - Feed The Streets (Official Music Video)',
      author: 'Rod Wave',
      sourceName: 'youtube',
    },
  };
  await notify(
    bot,
    channel,
    player,
    failed,
    new (require('discord.js').EmbedBuilder)().setTitle('Failed'),
    true,
  );
  let output,
    called = 0;
  const rawTrack = (sourceName, uri, title) => ({ encoded: 'mock-' + sourceName,
    info: { sourceName, uri, title, author: 'Synthetic artist', identifier: 'synthetic',
      length: 1000, artworkUrl: 'https://example.invalid/art.png' } });
  node.rest.makeRequest = async (method, path) => {
    called++;
    assert.equal(method, 'GET');
    assert.equal(decodeURIComponent(path.split('=')[1]), 'scsearch:Rod Wave - Feed The Streets');
    return {loadType:'search', data:[
      rawTrack('youtube','https://www.youtube.com/watch?v=synthetic','Wrong source'),
      rawTrack('soundcloud','https://soundcloud.com/synthetic/song',other.info.title),
    ]};
  };
  const click = buttons.listeners('collect')[0];
  const listener = {
    guildId: 'g',
    client: bot,
    user: { id: 'u' },
    member: { voice: { channelId: 'v' } },
    reply: async (p) => {
      output = p;
    },
    deferReply: async (p) => {
      assert.equal(p.flags, 64);
    },
    editReply: async (p) => {
      output = p;
      return { createMessageComponentCollector: () => select };
    },
  };
  await click({ ...listener, member: { voice: { channelId: 'other' } } });
  assert.equal(called, 0);
  await click(listener);
  assert.equal(called, 1);
  assert.equal(output.components[0].toJSON().components[0].options.length, 1);
  const choose = select.listeners('collect')[0];
  let added,
    played = 0;
  // Existing player must retain its node rather than creating a different one.
  player.queue = { add: t => { added = t; }, length: 0 };
  player.play = () => { played++; };
  bot.riffy.createPlayer = () => { throw Error('must reuse existing player'); };
  await choose({ ...listener, member: { voice: { channelId: 'other' } }, values: ['0'] });
  assert.equal(added, undefined);
  await choose({ ...listener, values: ['0'], deferUpdate: async () => {} });
  assert.equal(added.info.title, other.info.title);
  assert.equal(added.info.sourceName, 'soundcloud');
  assert.equal(played, 1);

  // Exercise the real Riffy last-track event and Cerberus' history handler offline.
  const historyPlayer = {
    current: song,
    riffy: bot.riffy,
    queue: new Queue(),
    guildId: 'history',
    voiceChannel: 'v',
    is247: true,
    play: async () => {},
    addToPreviousTrack(track) { this.previous = track; },
  };
  Player.prototype.trackEnd.call(historyPlayer, historyPlayer, song, { reason: 'finished' });
  assert.deepEqual(historyPlayer.history, [song]);
  bot.riffy.emit('queueEnd', historyPlayer);
  assert.deepEqual(historyPlayer.history, [song]);
  // The same track object is intentionally played again.
  bot.riffy.emit('trackStart', historyPlayer, song);
  Player.prototype.trackEnd.call(historyPlayer, historyPlayer, song, { reason: 'finished' });
  assert.deepEqual(historyPlayer.history, [song, song]);
  historyPlayer.is247 = false;
  historyPlayer.destroy = () => bot.riffy.players.delete('history');
  bot.riffy.players.set('history', historyPlayer);
  await bot.riffy.listeners('queueEnd')[0](historyPlayer);
  assert.equal(bot.riffy.players.has('history'), false);
  const readHistory = (channelId) => commands.get('history').run(bot, {
    guildId: 'history', member: { voice: { channelId } }, reply: (payload) => payload,
  });
  assert.match((await readHistory('v')).embeds[0].data.description, /Midnight Pulse/);
  assert.equal((await readHistory('another-voice-channel')).flags, 64);


  const playCommand = commands.get('play');
  const existingTrack = { info: { title: 'Existing queue item' } };
  const playPlayer = { queue: new Queue(), play: async () => { throw new Error('offline test'); } };
  playPlayer.queue.add(existingTrack);
  bot.riffy.players.delete('g');
  const playNode = { connected:true, sessionId:'fake', rest:{version:'v4', async makeRequest(method, path) {
    assert.equal(method,'GET');
    assert.equal(decodeURIComponent(path.split('=')[1]),'https://soundcloud.com/synthetic/track');
    return { loadType:'track', data:rawTrack('soundcloud','https://soundcloud.com/synthetic/track','New track') };
  }} };
  bot.riffy.leastUsedNodes = [playNode];
  bot.riffy.createPlayer = (node, options) => {
    assert.equal(node,playNode);
    bot.riffy.players.set(options.guildId,playPlayer);
    playPlayer.node=node;
    return playPlayer;
  };
  const playInteraction = {
    guildId: 'g', channelId: 'c', member: { voice: { channelId: 'v' } },
    user: { id: 'u', username: 'test', displayAvatarURL: () => avatar },
    options: { getString: (name) => name === 'name' ? 'https://soundcloud.com/synthetic/track' : null },
    deferReply: async () => {},
    editReply: async (payload) => { output = payload; },
  };
  const logError = console.error;
  try {
    console.error = (...args) => {
      if (args[0] !== '[Playback start failed]') logError(...args);
    };
    await playCommand.run(bot, playInteraction);
  } finally {
    console.error = logError;
  }
  assert.match(output.content, /Could not start playback/);
  assert.deepEqual([...playPlayer.queue], [existingTrack]);
  playPlayer.play = async () => { playPlayer.playing = true; };
  await playCommand.run(bot, playInteraction);
  assert.equal(output.embeds[0].toJSON().author.name, 'Added to Queue');
  assert.equal(playPlayer.queue.length, 2);
  const { version: botVersion } = require('../package.json');
  const { printWatermark } = require('../util/pw');
  const banner = [];
  const log = console.log;
  try {
    console.log = (message) => banner.push(message);
    printWatermark();
  } finally {
    console.log = log;
  }
  assert.ok(banner.some((line) => line.includes('Version: v' + botVersion)));
  assert.ok(banner.some((line) => line.includes('Node.js: ' + process.version)));
  await commands.get('ping').run({
    user: { username: 'Cerberus Music', displayAvatarURL: () => avatar },
    ws: { ping: 25 }, uptime: 1000,
    riffy: {
      nodes: [{ name: 'Host 1' }, { name: 'Host 2' }, { name: 'Host 3' }],
      nodeMap: new Map([['Host 1', { connected: true }], ['Host 2', { connected: false }]]),
    },
  }, {
    user: { username: 'Test', displayAvatarURL: () => avatar },
    reply: async () => {},
    editReply: async (payload) => { output = payload; },
  });
  const ping = output.embeds[0].toJSON();
  assert.ok(ping.description.includes('v' + botVersion));
  const nodeStatus = ping.fields.find((field) => field.name.includes('Lavalink')).value;
  assert.match(nodeStatus, /1 \/ 3 Online/);
  assert.match(nodeStatus, /🔴 `Host 3`/);
  console.log('Passed version banner and /ping node status regressions.');

  console.log('Passed /play failure reporting and final-track history regressions.');
  console.log('Passed session commands, voice restrictions and SoundCloud recovery.');
  console.log('Passed registry, reply styling, permissions, help, queue, controls and card checks.');
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
