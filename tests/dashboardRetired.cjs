const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { readFileSync, existsSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { MessageFlags } = require('discord.js');
const dashboard = require('../commands/utility/dashboard');
const { palette, color } = require('../util/brand');
const { style } = require('../util/commandStyle');
const website = require('../util/website');
const root = path.resolve(__dirname, '..');

test('web-player bridge and direct dependency are absent from the source', () => {
  assert.equal(existsSync(path.join(root, 'util/dashboardLink.js')), false);
  assert.equal(existsSync(path.join(root, 'util/fpsLink.js')), false);
  const pkg = require('../package.json');
  const lock = require('../package-lock.json');
  assert.equal(pkg.dependencies['socket.io-client'], undefined);
  assert.equal(lock.packages[''].dependencies['socket.io-client'], undefined);
  assert.equal(lock.packages['node_modules/socket.io-client'], undefined);
  assert.doesNotMatch(readFileSync(path.join(root, '.env.example'), 'utf8'), /^DASHBOARD_\w+=/m);
});

test('dashboard command is private coming-soon information only even with legacy settings', async (t) => {
  const values = {
    DASHBOARD_TRANSPORT: 'fps',
    DASHBOARD_URL: 'https://old-web-player.example.test',
    DASHBOARD_LINK_TOKEN: 'synthetic-unused-token',
  };
  const old = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  try {
    Object.assign(process.env, values);
    const noAccess = new Proxy({}, { get() { assert.fail('No client data is needed'); } });
    let payload;
    const interaction = new Proxy({
      reply: async (value) => { payload = value; },
    }, { get(target, key) {
      assert.equal(key, 'reply');
      return target[key];
    } });
    await dashboard.run(noAccess, interaction);
    assert.equal(payload.flags, MessageFlags.Ephemeral);
    assert.deepEqual(payload.allowedMentions, { parse: [] });
    assert.match(payload.content, /web dashboard is coming soon/i);
    assert.doesNotMatch(payload.content, /https?:|old-web-player|synthetic-unused-token/);
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test('bot startup keeps Discord voice handling without loading or invoking a dashboard bridge', () => {
  const source = readFileSync(path.join(root, 'bot.js'), 'utf8');
  const fakeProcess = new EventEmitter();
  fakeProcess.env = {
    DASHBOARD_TRANSPORT: 'fps',
    DASHBOARD_URL: 'https://unused.example.test',
    DASHBOARD_LINK_TOKEN: 'synthetic-unused-token',
  };
  const calls = [];
  let bot;
  class FakeClient extends EventEmitter {
    constructor(options) {
      super();
      bot = this;
      this.options = options;
    }
    login() { calls.push('discord-login'); return Promise.resolve(); }
  }
  const fakeRequire = (name) => {
    switch (name) {
      case 'dotenv': return { config() {} };
      case 'discord.js': return {
        Client: FakeClient,
        GatewayIntentBits: { Guilds: 1, GuildVoiceStates: 2, GuildMessages: 4 },
        GatewayDispatchEvents: { VoiceStateUpdate: 'VOICE_STATE_UPDATE', VoiceServerUpdate: 'VOICE_SERVER_UPDATE' },
      };
      case 'fs': return { readdirSync: () => ['ready.js'] };
      case 'path': return path;
      case './config.js': return { commandsDir: './commands' };
      case './util/pw.js': return { printWatermark() {} };
      case './player.js': return { initializePlayer(client) {
        calls.push('lavalink-init');
        client.riffy = { updateVoiceState: (event) => calls.push(event.t) };
      } };
      case './util/commands': return { loadCommands: () => new Map([['play', {}], ['dashboard', {}]]) };
      case path.join(root, 'events', 'ready.js'): return { name: 'clientReady', once: true, execute: () => calls.push('discord-ready') };
      default: assert.fail('Unexpected startup dependency: ' + name);
    }
  };
  fakeRequire.cache = {};
  fakeRequire.resolve = (name) => name;
  vm.runInNewContext(source, {
    require: fakeRequire, __dirname: root, process: fakeProcess,
    console: { log() {}, warn() {}, error() {} },
  }, { filename: 'bot.js' });
  assert.deepEqual(calls, ['lavalink-init', 'discord-login']);
  bot.emit('clientReady');
  bot.emit('raw', { t: 'VOICE_STATE_UPDATE' });
  bot.emit('raw', { t: 'VOICE_SERVER_UPDATE' });
  bot.emit('raw', { t: 'MESSAGE_CREATE' });
  assert.deepEqual(calls, ['lavalink-init', 'discord-login', 'discord-ready', 'VOICE_STATE_UPDATE', 'VOICE_SERVER_UPDATE']);
});

test('dashboard notice matches the website palette, branded heading and correct public product URL', () => {
  assert.equal(palette.mint, '#85f8ce');
  assert.equal(palette.forest, '#06130e');
  assert.equal(website, 'https://cerberusmusic.org/');
  const reply = style({ content: 'Web dashboard is coming soon.', flags: MessageFlags.Ephemeral }, 'dashboard', undefined, 'utility');
  const embed = reply.embeds[0].toJSON();
  assert.equal(reply.flags, MessageFlags.Ephemeral);
  assert.match(embed.title, /coming soon/i);
  assert.equal(embed.author.url, website);
  assert.match(embed.author.name, /^Cerberus Music/);
  assert.equal(embed.color, color(palette.utility));
  assert.ok(embed.footer.text.startsWith('Cerberus Music v' + require('../package.json').version + '  '));
});


test('ready event advertises exact public website activity and preserves command and Riffy setup', async () => {
  const { ActivityType } = require('discord.js');
  const config = require('../config');
  const events = [];
  const mod = { exports: {} };
  const source = readFileSync(path.join(root, 'events', 'ready.js'), 'utf8');
  class FakeRest {
    setToken(token) { assert.equal(token, 'synthetic-token'); return this; }
    async put(route, { body }) { events.push(['commands', route, body]); }
  }
  vm.runInNewContext(source, {
    module: mod, require: name => {
      assert.equal(name, 'discord.js');
      return { ActivityType, REST: FakeRest, Routes: { applicationCommands: id => 'commands/' + id } };
    }, console: { log() {}, error() {} }, process: { env: {} },
  });
  assert.equal(mod.exports.name, 'clientReady');
  assert.equal(mod.exports.once, true);
  assert.equal(config.activityName, '/help | cerberusmusic.org');
  const client = {
    config: { ...config, TOKEN: 'synthetic-token' },
    user: { id: 'bot', username: 'Cerberus', setActivity: activity => events.push(['activity', activity.name, activity.type]) },
    riffy: { init: id => events.push(['riffy', id]) },
    commands: [{ name: 'help', description: 'Help' }, { name: 'play', description: 'Play' }]
  };
  await mod.exports.execute(client);
  assert.deepEqual(events.map(row => row[0]), ['riffy', 'commands', 'activity']);
  assert.deepEqual(events[0], ['riffy', 'bot']);
  assert.equal(events[1][1], 'commands/bot');
  assert.equal(events[1][2].map(x => x.name).join(','), 'help,play');
  assert.deepEqual(events[2], ['activity', '/help | cerberusmusic.org', ActivityType.Watching]);
});


test('moonlit help and status accents match the Music profile and canonical README navigation', async () => {
  const { loadCommands } = require('../util/commands');
  const { Collection } = require('discord.js');
  const commands=loadCommands();
  const icon='https://example.test/profile.png';
  const client={commands,user:{id:'123456789012345678',username:'Cerberus',displayAvatarURL:()=>icon},guilds:{cache:new Collection()},ws:{ping:12},uptime:1000,riffy:{nodes:new Map()}};
  let help, ping;
  await commands.get('help').run(client,{options:{getString:()=>null},reply:async p=>{help=p;}});
  await commands.get('ping').run(client,{user:{username:'test',displayAvatarURL:()=>icon},reply:async()=>{},editReply:async p=>{ping=p;}});
  assert.equal(help.embeds[0].toJSON().color,0xd8ead5);
  assert.equal(help.embeds[0].toJSON().thumbnail.url,icon);
  assert.equal(ping.embeds[0].toJSON().color,0xd8ead5);
  assert.match(help.embeds[0].data.fields.at(-1).value,/https:\/\/cerberusmusic\.org\//);
  assert.equal(style(help,'help',icon,'utility').embeds[0].toJSON().color,0xd8ead5);
  assert.equal(style({content:'❌ Error'},'help',icon,'utility').embeds[0].toJSON().color,0xff758f);
  const readme=readFileSync(path.join(root,'README.md'),'utf8');
  const contributing=readFileSync(path.join(root,'CONTRIBUTING.md'),'utf8');
  assert.match(readme,/github\.com\/Cerberus-Bots\/Cerberus-Music\/releases/);
  assert.match(readme,/git clone --branch main https:\/\/github\.com\/Cerberus-Bots\/Cerberus-Music\.git/);
  assert.doesNotMatch(readme+contributing,/github\.com\/lowtidecoder\/Cerberus-Music/);
  for (const relative of ['pics/cerberus-music-banner.svg','commands/playback','commands/queue','commands/audio','commands/utility']) {
    assert.ok(readme.includes(']('+relative+')'));
    assert.ok(existsSync(path.join(root,relative)));
  }
  for(const [anchor,heading] of [['commands','Commands'],['self-hosting','Self-Hosting']]){
    assert.ok(readme.includes('](#'+anchor+')'));
    assert.ok(readme.includes('## '+heading));
  }
});
