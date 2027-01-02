const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Riffy } = require('riffy');
const play = require('../commands/playback/play');

function deferred() {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
}

function fixture() {
  const nodeMap = new Map(), players = new Map(), requests = [];
  function node(name, { players: reported = 0, calls = 0, gate, ready = true, fail = false } = {}) {
    const item = { name, connected: true, sessionId: ready ? 'synthetic' : null,
      stats: { players: reported }, info: { sourceManagers: ['soundcloud'] },
      rest: { version:'v4', calls, async makeRequest(method, path) {
        const query=decodeURIComponent(path.split('=')[1]).replace('scsearch:', '');
        requests.push({ name, query, method });
        if (gate) await gate.promise;
        this.calls++;
        if (fail) throw new Error('synthetic node outage');
        return { loadType:'search', data:[{ encoded:'synthetic:' + query, info:{
          identifier: query, title: query, author:'Synthetic', length:5000, sourceName:'soundcloud',
          uri:'https://soundcloud.com/demo/' + encodeURIComponent(query),
          artworkUrl:'https://example.invalid/art.png'
        }}] };
      }}
    };
    nodeMap.set(name,item); return item;
  }
  // Exact installed Riffy getter sorts only lifetime REST calls.
  const riffy={ nodeMap, players, initiated:true,
    get leastUsedNodes(){ return Object.getOwnPropertyDescriptor(Riffy.prototype,'leastUsedNodes').get.call(this); },
    createPlayer(n, options) {
      const p={ ...options, node:n, queue:[], playCalls:0, async play(){ this.playing=true; this.playCalls++; },
        destroy(){ players.delete(this.guildId); } };
      p.queue.add = track=>p.queue.push(track);
      p.queue.remove = index=>p.queue.splice(index,1);
      players.set(options.guildId,p); return p;
    }
  };
  const avatar = ()=> 'https://example.invalid/icon.png';
  const client={ riffy, user:{ displayAvatarURL:avatar }};
  const interactions=[];
  async function run(guild, query) {
    const payloads=[];
    const i={guildId:guild, channelId:'text-'+guild, member:{voice:{channelId:'voice-'+guild}},
      user:{id:'requester-'+guild, username:'Member '+guild,displayAvatarURL:avatar},
      options:{getString:k=>k==='name'?query:'scsearch'},
      async deferReply(){this.deferred=true;}, async editReply(p){payloads.push(p);},
      async reply(p){payloads.push(p);}
    };
    interactions.push({guild,payloads});
    await play.run(client,i);
    return payloads;
  }
  return { riffy,node,run,players,requests,interactions };
}

test('simultaneous independent guilds resolve and start without waiting for another guild',async()=>{
  const f=fixture(), gate=deferred();
  const slow=f.node('slow',{gate}), fast=f.node('fast');
  const first=f.run('A','sample-a');
  await Promise.resolve(); await Promise.resolve();
  assert.equal(f.requests[0].name,'slow');
  const second=f.run('B','sample-b');
  await Promise.resolve(); await Promise.resolve();
  // On the old implementation both requests choose slow before either completes.
  const selected=f.requests[1]?.name;
  gate.resolve();
  await Promise.all([first,second]);
  assert.equal(selected,'fast');
  assert.equal(f.players.get('A').node,slow);
  assert.equal(f.players.get('B').node,fast);
  assert.equal(f.players.get('A').voiceChannel,'voice-A');
  assert.equal(f.players.get('B').voiceChannel,'voice-B');
  assert.equal(f.players.get('A').queue[0].info.requester,'requester-A');
  assert.equal(f.players.get('B').queue[0].info.requester,'requester-B');
  assert.equal(f.players.get('A').playCalls,1);
  assert.equal(f.players.get('B').playCalls,1);
  f.players.get('A').destroy();
  assert.equal(f.players.has('A'),false);
  assert.equal(f.players.get('B').playing,true);
  assert.equal(f.players.get('B').queue[0].info.title,'sample-b');
});

test('new guild prefers current player load, not smaller lifetime request count',async()=>{
  const f=fixture();
  f.node('busy',{players:12,calls:0});
  const idle=f.node('idle',{players:0,calls:400});
  await f.run('new','sample');
  assert.equal(f.players.get('new').node,idle);
});

test('existing guild stays pinned while a new guild uses another available node', async()=>{
  const f=fixture();
  const a=f.node('a'), b=f.node('b');
  await f.run('A','one');
  await f.run('B','two');
  await f.run('A','three');
  assert.equal(f.players.get('A').node,a);
  assert.equal(f.players.get('B').node,b);
  assert.deepEqual(f.players.get('A').queue.map(t=>t.info.title),['one','three']);
  assert.deepEqual(f.players.get('B').queue.map(t=>t.info.title),['two']);
});

test('a ready backup is tried once after a failing node; unrelated guild remains intact',async()=>{
  const f=fixture();
  const a=f.node('a',{fail:true}), b=f.node('b');
  await f.run('A','one');
  await f.run('B','two');
  assert.equal(f.players.get('A').node,b);
  assert.equal(f.players.get('B').node,b);
  assert.equal(f.requests.filter(r=>r.query==='one'&&r.name===a.name).length,1);
  assert.equal(f.requests.filter(r=>r.query==='one'&&r.name===b.name).length,1);
  assert.deepEqual(f.players.get('A').queue.map(t=>t.info.title),['one']);
  assert.deepEqual(f.players.get('B').queue.map(t=>t.info.title),['two']);
});

test('connected WebSocket without a ready session is skipped',async()=>{
  const f=fixture(); f.node('unready',{ready:false});
  const ready=f.node('ready',{calls:100});
  await f.run('A','one');
  assert.equal(f.players.get('A')?.node,ready);
  assert.equal(f.requests.find(r=>r.name==='unready'),undefined);
});

test('play retains no unbounded global song/requester bookkeeping',async()=>{
  const f=fixture(); f.node('a');
  await f.run('A','one');
  await f.run('B','two');
  assert.equal(Object.hasOwn(play,'queueNames'),false);
  assert.equal(Object.hasOwn(play,'requesters'),false);
});

test('a burst of three new guilds spreads across current pending work', async()=>{
  const f=fixture(), gate=deferred();
  const a=f.node('a',{gate}), b=f.node('b',{gate}), c=f.node('c',{gate});
  const all=['A','B','C'].map(g=>f.run(g,'sample-'+g));
  await Promise.resolve(); await Promise.resolve();
  const chosen=f.requests.map(r=>r.name);
  gate.resolve();
  await Promise.all(all);
  assert.deepEqual(chosen,['a','b','c']);
  assert.deepEqual([f.players.get('A').node,f.players.get('B').node,f.players.get('C').node],[a,b,c]);
});

test('a failed lookup cools down the failing node for new requests', async()=>{
  const f=fixture();
  const a=f.node('a',{fail:true}), b=f.node('b',{players:1});
  await f.run('A','one');
  await f.run('B','two');
  // First request tries the failing node; the next prefers the healthy backup.
  assert.equal(f.requests.filter(r=>r.name===a.name).length,1);
  assert.equal(f.players.get('A').node,b);
  assert.equal(f.players.get('B').node,b);
});
