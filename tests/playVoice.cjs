const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Isolate the command entry point, with no Discord client or Lavalink requests.
// The mock embed preserves response descriptions for assertions.
class EmbedBuilder {
  constructor() { this.data = {}; }
  setColor(value) { this.data.color = value; return this; }
  setAuthor(value) { this.data.author = value; return this; }
  setDescription(value) { this.data.description = value; return this; }
  setFooter(value) { this.data.footer = value; return this; }
  setTitle(value) { this.data.title = value; return this; }
  setURL(value) { this.data.url = value; return this; }
  setThumbnail(value) { this.data.thumbnail = value; return this; }
}

function fixture({ existingVoice, callerVoice = 'room-a', member = true, duringResolve, duringSelection, query = 'https://soundcloud.com/synthetic/song', source = null, selection = 'scsearch', supported = ['soundcloud','spotify'], expire = false } = {}) {
  const player = {
    voiceChannel: 'room-a',
    queue: [],
    playCalls: 0,
    async play() { this.playCalls++; this.playing = true; },
  };
  player.queue.add = (track) => player.queue.push(track);
  const players = new Map();
  if (existingVoice) {
    player.voiceChannel = existingVoice;
    players.set('guild', player);
  }
  const calls = { resolve: 0, connect: [], identifiers: [], picks: 0, unauthorizedAccepted: null, ack: 0 };
  const responses = { replies: [], edits: [], defer: 0 };
  const voice = { channelId: callerVoice };
  const interaction = {
    guildId: 'guild',
    channelId: 'text',
    member: member ? { voice } : null,
    user: { id: 'user', username: 'requester', displayAvatarURL: () => 'https://example.test/icon.png' },
    options: { getString: (name) => name === 'name' ? query : source },
    async deferReply(options) { responses.defer++; responses.deferOptions = options; this.deferred = true; },
    async reply(payload) { responses.replies.push(payload); },
    async editReply(payload) {
      responses.edits.push(payload);
      if (!payload.components?.length) return;
      return { async awaitMessageComponent({ filter, time }) {
        calls.picks++;
        assert.equal(time,30000);
        const picked = {customId:'cerberus_play_source', user:{id:'user'}, guildId:'guild', member:{voice}, values:[selection],
          async deferUpdate(){ calls.ack++; duringSelection?.({voice,players,player,node}); }};
        calls.unauthorizedAccepted = filter({...picked,user:{id:'other'}});
        assert.equal(filter(picked),true);
        if(expire) throw Error('timeout');
        return picked;
      }};
    },
  };
  const resolvedTrack = {
    encoded:'synthetic',
    info: { title: 'Example track', author: 'An artist', uri: 'https://soundcloud.com/synthetic/song',
      length: 120000, sourceName:'soundcloud', identifier:'synthetic', artworkUrl:'https://example.invalid/cover.png' },
  };
  const node = { connected:true, sessionId:'fake', info:{sourceManagers:supported}, rest:{version:'v4', async makeRequest(method, url){
    calls.resolve++;
    calls.identifiers.push(decodeURIComponent(url.split('=')[1]));
    duringResolve?.({ voice, players, player });
    return query.startsWith('http') ? { loadType:'track', data:resolvedTrack } : {loadType:'search',data:[resolvedTrack]};
  }} };
  player.node = node;
  const riffy = {
    players, initiated:true,
    leastUsedNodes: [node],
    createPlayer(chosen, options) {
      assert.equal(chosen,node); calls.connect.push(options); players.set(options.guildId,player); return player;
    },
  };
  const module = { exports: {} };
  const code = fs.readFileSync(path.resolve(__dirname, '../commands/playback/play.js'), 'utf8');
  vm.runInNewContext('(function(require,module){' + code + '\n})', { console })(
    (name) => {
      if (name === 'discord.js')
        return { ...require('discord.js'), MessageFlags: { Ephemeral: 64 }, EmbedBuilder, PermissionFlagsBits: { SendMessages: 1 }, ApplicationCommandOptionType: { String: 3 } };
      if (name.endsWith('/config.js')) return { embedColor: 0xaa83ff };
      if (name.endsWith('/util/musicSearch')) return require('../util/musicSearch');
      throw Error('Unexpected dependency: ' + name);
    },
    module,
  );
  const client = { riffy, user: { displayAvatarURL: () => 'https://example.test/icon.png' } };
  return { run: () => module.exports.run(client, interaction), calls, responses, player, resolvedTrack };
}

test('/play rejects callers in a different active voice channel before resolving', async () => {
  const f = fixture({ existingVoice: 'room-b' });
  await f.run();
  assert.equal(f.calls.resolve, 0);
  assert.equal(f.calls.connect.length, 0);
  assert.equal(f.player.queue.length, 0);
  assert.equal(f.responses.replies[0].flags, 64);
  assert.match(f.responses.replies[0].content, /same voice channel/i);
});

test('/play checks for a new conflicting player created during music resolution', async () => {
  const f = fixture({ duringResolve: ({ players, player }) => {
    player.voiceChannel = 'room-b';
    players.set('guild', player);
  } });
  await f.run();
  assert.equal(f.calls.resolve, 1);
  assert.equal(f.calls.connect.length, 0);
  assert.equal(f.player.queue.length, 0);
  assert.match(f.responses.edits[0].content, /same voice channel/i);
});

for (const newVoice of ['room-b', null]) {
  test(`/play refuses a caller who changes voice to ${newVoice} during resolution`, async () => {
    const f = fixture({ duringResolve: ({ voice }) => { voice.channelId = newVoice; } });
    await f.run();
    assert.equal(f.calls.resolve, 1);
    assert.equal(f.calls.connect.length, 0);
    assert.equal(f.player.queue.length, 0);
    assert.match(f.responses.edits[0].content, /voice channel/i);
  });
}

test('/play permits a caller already in the active voice channel', async () => {
  const f = fixture({ existingVoice: 'room-a' });
  await f.run();
  assert.equal(f.calls.resolve, 1);
  assert.equal(f.calls.connect.length, 0); // existing player reused
  assert.equal(f.player.playCalls, 1);
  assert.equal(f.player.queue[0].info.title, f.resolvedTrack.info.title);
  assert.equal(f.responses.edits[0].embeds[0].data.author.name, 'Added to Queue');
});

test('/play supports joining a new voice session when none exists', async () => {
  const f = fixture();
  await f.run();
  assert.equal(f.calls.connect[0].voiceChannel, 'room-a');
  assert.equal(f.player.playCalls, 1);
  assert.equal(f.player.queue.length, 1);
});

test('/play provides a normal voice-required reply for a missing guild member', async () => {
  const f = fixture({ member: false });
  await f.run();
  assert.equal(f.calls.resolve, 0);
  assert.equal(f.calls.connect.length, 0);
  assert.equal(f.responses.replies[0].flags, 64);
  assert.match(f.responses.replies[0].embeds[0].data.description, /need to be in a voice channel/i);
});

// Execute the real /search command and capture its select-menu collector.
function searchFixture({ duringAck, existingVoice, recovery } = {}) {
  const voice = { channelId: 'room-a' };
  const player = { voiceChannel: existingVoice || 'room-a', queue: [], playCalls: 0,
    async play() { this.playCalls++; this.playing = true; } };
  player.queue.add = (track) => player.queue.push(track);
  const players = new Map(existingVoice ? [['guild', player]] : []);
  const calls = { connect: [], edits: [], replies: [], stops: [] };
  const callbacks = {};
  const collector = { on(event, fn) { callbacks[event] = fn; }, stop(reason) { calls.stops.push(reason); } };
  const track = { encoded:'synthetic', info: { title: 'Song', author: 'Artist', length: 1000,
    uri: 'https://soundcloud.com/synthetic/song', sourceName: 'soundcloud', identifier:'synthetic' } };
  const node = { connected:true, sessionId:'fake', rest:{version:'v4', async makeRequest(){
    return { loadType:'search', data:[track] };
  }} };
  player.node = node;
  const client = { user: { displayAvatarURL: () => 'https://example.test/icon.png' }, riffy: {
    players, initiated:true, leastUsedNodes:[node],
    createPlayer(chosen, options) { assert.equal(chosen,node); calls.connect.push(options);
      players.set(options.guildId,player); return player; },
  } };
  const interaction = { guildId: 'guild', channelId: 'text', member: { voice }, user: { id: 'user' },
    options: { getString: name => name==='query' ? 'Song' : null }, async deferReply() {}, async editReply() {
      return { createMessageComponentCollector: () => collector }; },
  };
  const selection = { guildId: 'guild', user: { id: 'user' }, member: { voice }, values: ['0'],
    async deferUpdate() { duringAck?.({ voice, player, players }); },
    async reply(payload) { calls.replies.push(payload); },
    async editReply(payload) { calls.edits.push(payload); },
  };
  const module = { exports: {} };
  const code = fs.readFileSync(path.resolve(__dirname, '../commands/playback/search.js'), 'utf8');
  vm.runInNewContext('(function(require,module){' + code + '\n})', { console })((name) => {
    if (name === 'discord.js') return require('discord.js');
    if (name.endsWith('/config.js')) return { embedColor: 0x85f8ce };
    if (name.endsWith('/musicCard')) return { clock: () => '0:01' };
    if (name.endsWith('/commandStyle')) return { themeReplies() {} };
    if (name.endsWith('/musicSearch')) return require('../util/musicSearch');
    throw Error('Unexpected dependency: ' + name);
  }, module);
  return { player, calls, track, async run() {
    await module.exports.run(client, interaction, recovery);
    await callbacks.collect(selection);
  } };
}

for (const movedTo of [null, 'room-b']) {
  test(`/search ignores a stale selection if caller moves to ${movedTo} during acknowledgement`, async () => {
    const f = searchFixture({ duringAck: ({ voice }) => { voice.channelId = movedTo; } });
    await f.run();
    assert.equal(f.calls.connect.length, 0);
    assert.equal(f.player.queue.length, 0);
    assert.equal(f.player.playCalls, 0);
    assert.match(f.calls.edits[0].content, /voice channel/i);
  });
}

test('/search does not mutate a conflicting player created during acknowledgement', async () => {
  const f = searchFixture({ duringAck: ({ player, players }) => {
    player.voiceChannel = 'room-b'; players.set('guild', player);
  } });
  await f.run();
  assert.equal(f.calls.connect.length, 0);
  assert.equal(f.player.queue.length, 0);
  assert.equal(f.player.playCalls, 0);
  assert.match(f.calls.edits[0].content, /voice channel/i);
});

test('/search adds and plays the selected track once when voice stays unchanged', async () => {
  const f = searchFixture({ existingVoice: 'room-a' });
  await f.run();
  assert.equal(f.calls.connect.length, 0); // existing player reused
  assert.equal(f.player.queue[0].info.title, f.track.info.title);
  assert.equal(f.player.queue[0].info.requester, 'user');
  assert.equal(f.player.playCalls, 1);
  assert.match(f.calls.edits[0].content, /Added/);
});


test('/play rejects an unapproved direct URL before resolving or connecting', async () => {
  const f = fixture({ query: 'https://127.0.0.1/private' });
  await f.run();
  assert.equal(f.calls.resolve, 0);
  assert.equal(f.calls.connect.length, 0);
  assert.equal(f.player.queue.length, 0);
  assert.match(f.responses.edits[0].content, /not supported/);
});


test('/play asks the requester for a confirmed source before a text lookup', async () => {
  const f = fixture({query:'Synthetic song'});
  await f.run();
  assert.equal(f.calls.picks,1);
  assert.equal(f.calls.unauthorizedAccepted,false);
  assert.equal(f.calls.ack,1);
  assert.equal(f.responses.deferOptions.flags,64);
  const menu = f.responses.edits[0].components[0].toJSON().components[0];
  assert.deepEqual(menu.options.map(o=>o.value),['scsearch','spsearch']);
  assert.deepEqual(f.calls.identifiers,['scsearch:Synthetic song']);
  assert.equal(f.player.playCalls,1);
  assert.equal(f.responses.edits.at(-1).components.length,0);
});

test('/play explicit source skips the prompt', async () => {
  const f = fixture({query:'Synthetic song',source:'scsearch'});
  await f.run();
  assert.equal(f.calls.picks,0);
  assert.deepEqual(f.calls.identifiers,['scsearch:Synthetic song']);
});

test('/play expired source selection never creates a player or sends music lookups', async () => {
  const f = fixture({query:'Synthetic song',expire:true});
  await f.run();
  assert.equal(f.calls.resolve,0);
  assert.equal(f.calls.connect.length,0);
  assert.match(f.responses.edits.at(-1).content,/expired/i);
});

test('/play refuses a platform which vanished while the menu was open', async () => {
  const f = fixture({query:'Synthetic song',duringSelection:({node})=>{node.info.sourceManagers=['spotify'];}});
  await f.run();
  assert.equal(f.calls.resolve,0);
  assert.equal(f.calls.connect.length,0);
  assert.match(f.responses.edits.at(-1).content,/no longer available/i);
});

test('/play refuses selection when the caller moves voice during acknowledgement', async () => {
  const f = fixture({query:'Synthetic song',duringSelection:({voice})=>{voice.channelId='room-b';}});
  await f.run();
  assert.equal(f.calls.resolve,0);
  assert.equal(f.calls.connect.length,0);
  assert.match(f.responses.edits.at(-1).content,/voice channel/i);
});

test('/play rejects forged source values and unknown node capabilities', async () => {
  for (const f of [fixture({query:'Synthetic song',selection:'made-up'}),fixture({query:'Synthetic song',supported:[]})]){
    await f.run();
    assert.equal(f.calls.resolve,0);
    assert.equal(f.calls.connect.length,0);
  }
});


test('/play premium-only source selection shows a truthful unavailable notice without a lookup',async()=>{
  const f=fixture({query:'Synthetic song',supported:['soundcloud','youtube'],selection:'ytsearch'});
  await f.run();
  assert.equal(f.calls.resolve,0);
  assert.equal(f.calls.connect.length,0);
  assert.match(f.responses.edits.at(-1).content,/future Cerberus Premium/);
});
