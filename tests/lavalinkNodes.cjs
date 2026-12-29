const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { Riffy } = require('riffy');
const { Node } = require('riffy/build/structures/Node');
const { buildNodes, MAX_NODES } = require('../util/lavalinkNodes');

test('blank slots never enable a public fallback; legacy defaults remain', () => {
  assert.deepEqual(buildNodes({}), []);
  const nodes = buildNodes({
    LAVA_HOST_1: 'host.internal', LAVA_PASS_1: 'fake',
    LAVA_HOST_2: 'unused.internal', LAVA_PASS_2: '',
    LAVA_HOST_3: 'host2.internal', LAVA_PASS_3: 'fake',
  });
  assert.deepEqual(nodes.map(({name, secure, port}) => ({name, secure, port})), [
    {name:'Lava Host #1', secure:false,port:2336},
    {name:'Lava Host #3', secure:false,port:25022},
  ]);
});

test('TLS node uses HTTPS and WSS via installed Riffy constructor; no network', () => {
  const nodes = buildNodes({
    LAVA_HOST_4:'lavalink-free.cratehost.in', LAVA_PASS_4:'public-example-not-used',
    LAVA_PORT_4:'443', LAVA_SECURE_4:' TRUE ',
  });
  const riffy = new Riffy({}, nodes, {send() {}, restVersion:'v4'});
  // Riffy.init would make a network connection. Construct Node only.
  const node = new Node(riffy,nodes[0],riffy.options);
  assert.equal(node.restUrl,'https://lavalink-free.cratehost.in:443');
  assert.equal(node.rest.url,'https://lavalink-free.cratehost.in:443');
  assert.equal(node.wsUrl,'wss://lavalink-free.cratehost.in:443/v4/websocket');
  assert.equal(node.ws,null);
  assert.equal(node.connected,false);
});

test('all ten slots require explicit configuration and can be numbered sparsely', () => {
  assert.equal(MAX_NODES,10);
  const env = {};
  for(let i=1;i<=10;i++) {
    env['LAVA_HOST_'+i]='node'+i+'.example.invalid';
    env['LAVA_PASS_'+i]='fake';
    env['LAVA_SECURE_'+i]='true';
    env['LAVA_PORT_'+i]='';
  }
  assert.equal(buildNodes(env).length,10);
  assert.ok(buildNodes(env).every(n=>n.secure && n.port===443));
  delete env.LAVA_HOST_5;
  assert.equal(buildNodes(env).length,9);
});

test('invalid port, bool, embedded credentials or host URL fail closed without leaking credentials', () => {
  for (const extra of [
    {LAVA_PORT_1:'oops'}, {LAVA_PORT_1:'0'}, {LAVA_PORT_1:'65536'},
    {LAVA_PORT_1:'2e3'}, {LAVA_SECURE_1:'yes'}, {LAVA_HOST_1:'https://node.example'},
    {LAVA_HOST_1:'user:password@node.example'}, {LAVA_HOST_1:'node.example/path'},
    {LAVA_HOST_1:'node.example:443'}, {LAVA_HOST_1:'node.example?token=private'},
  ]) {
    assert.throws(()=>buildNodes({LAVA_HOST_1:'node.example',LAVA_PASS_1:'private-secret',...extra}),
      error=>/^Invalid Lavalink setting LAVA_/.test(error.message)&& !error.message.includes('private-secret'));
  }
});

test('actual config entry point reads TLS environment without connecting', () => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.startsWith('LAVA_')));
  Object.assign(env,{ LAVA_HOST_1:'node.example.invalid',LAVA_PORT_1:'443',LAVA_PASS_1:'fake',LAVA_SECURE_1:'true' });
  const result = spawnSync(process.execPath,['-e',"const n=require('./config').nodes; console.log(JSON.stringify(n.map(({host,port,secure})=>({host,port,secure}))));"],{cwd:require('node:path').join(__dirname,'..'),env,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  assert.deepEqual(JSON.parse(result.stdout),[{host:'node.example.invalid',port:443,secure:true}]);
});
