'use strict';
const $ = id => document.getElementById(id);
const clock = value => {
  const seconds = Math.max(0, Math.floor((Number(value) || 0) / 1000));
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};
let state = null, sampledAt = 0, mode = 'discord', pending = false, poll = null;
let draggingSeek = false, draggingVolume = false, seekTrack = null, advancing = false;
async function api(action, headers = {}) {
  const result = await fetch('/api/' + action, {
    method: 'POST', headers: { 'X-Cerberus': '1', ...headers }, signal: AbortSignal.timeout(8000),
  });
  if (!result.ok) throw Error(String(result.status));
  return result.json();
}
function showMode(next) {
  mode = next;
  $('discord').hidden = next !== 'discord';
  $('local').hidden = next !== 'local';
  $('discord-mode').setAttribute('aria-pressed', String(next === 'discord'));
  $('local-mode').setAttribute('aria-pressed', String(next === 'local'));
  if (next === 'discord') { $('audio').pause(); refresh(); }
}
$('discord-mode').onclick = () => showMode('discord');
$('local-mode').onclick = () => showMode('local');

function setTiming(position) {
  const duration = Number(state?.duration) || 0;
  const value = Math.max(0, Math.min(duration, Number(position) || 0));
  if (!draggingSeek) $('seek').value = String(value);
  $('elapsed').textContent = duration ? clock(value) : state?.title ? 'LIVE' : '0:00';
  $('duration').textContent = duration ? clock(duration) : '—';
}
function render(value) {
  const oldId = state?.trackId;
  if (state !== value) {
    advancing = oldId === value.trackId && value.position > (state?.position ?? 0) && !value.paused;
    sampledAt = performance.now();
  }
  state = value;
  $('guild').textContent = value.guild || 'Discord';
  $('channel').textContent = value.channel || 'Voice channel';
  const active = !!value.title;
  $('status').textContent = !active ? 'IDLE' : value.paused ? 'PAUSED' : 'NOW PLAYING';
  $('title').textContent = value.title || 'Ready for music';
  $('artist').textContent = value.artist || '';
  $('source').textContent = value.source || '';
  $('discord-art').classList.toggle('playing', active && !value.paused);
  if (oldId !== value.trackId) draggingSeek = false;
  $('seek').max = String(Math.max(1, value.duration || 1));
  $('seek').disabled = pending || !value.seekable;
  setTiming(value.position);
  $('toggle').textContent = value.paused ? '▶' : 'Ⅱ';
  $('toggle').setAttribute('aria-label', value.paused ? 'Resume' : 'Pause');
  $('skip').disabled = $('toggle').disabled = pending || !active;
  $('restart').disabled = pending || !value.seekable;
  $('volume').disabled = $('repeat').disabled = pending || !active;
  if (!draggingVolume) $('volume').value = String(value.volume ?? 100);
  $('volume-value').textContent = $('volume').value + '%';
  $('repeat').value = value.loop || 'none';
  $('count').textContent = value.count + (value.count === 1 ? ' track' : ' tracks');
  const entries = value.queue.map((entry, index) => {
    // Also handle a response from a previous server version during rollout.
    const item = document.createElement('li');
    const num = document.createElement('span');
    num.className = 'num'; num.textContent = String(index + 1).padStart(2, '0');
    const label = document.createElement('div');
    label.textContent = typeof entry === 'string' ? entry : entry.title;
    if (entry.artist) { const artist = document.createElement('small'); artist.textContent = entry.artist; label.append(artist); }
    item.append(num, label); return item;
  });
  if (!entries.length) { const empty = document.createElement('li'); empty.className = 'empty'; empty.textContent = 'No upcoming tracks yet.'; entries.push(empty); }
  $('queue-list').replaceChildren(...entries);
  $('hint').textContent = value.count > 25 ? 'Showing the next 25 tracks. Use /queue in Discord for more.' : 'Use /play in Discord to add a track.';
}
function fail(error, action) {
  if (error.message === '401') {
    $('notice').textContent = action || !$('room').hidden ? 'Run /dashboard in the same voice channel for a fresh code.' : '';
    $('room').hidden = true;
    $('login').hidden = false;
    state = null;
  } else {
    $('notice').textContent = error.message === '409' ? 'The track changed or a control is cooling down. Try again.' :
      error.message === '400' ? 'That control is unavailable for this track.' : 'Could not reach the player. Try again.';
  }
}
async function loadState() {
  render(await api('state'));
  if ($('room').hidden) {
    api('release').then(data => {
      $('version').textContent = 'Running v' + data.version + ' · Latest stable: ' + (data.latest || 'unavailable');
    }).catch(() => { $('version').textContent = 'Release lookup unavailable'; });
  }
  $('room').hidden = false;
  $('login').hidden = true;
}
async function refresh() {
  if (pending || poll || mode !== 'discord') return;
  poll = loadState().catch(error => fail(error)).finally(() => { poll = null; });
  await poll;
}
async function control(action, value, headers = {}) {
  if (pending || mode !== 'discord') return;
  pending = true;
  const track = state?.trackId;
  if (state) render(state);
  try {
    if (poll) await poll;
    if (value !== undefined) headers['X-Player-Value'] = String(value);
    if (track && action !== 'pair' && action !== 'logout') headers['X-Track-Id'] = track;
    await api(action, headers);
    if (action === 'logout') {
      state = null; $('room').hidden = true; $('login').hidden = false;
      $('notice').textContent = 'Disconnected from Discord.';
      return;
    }
    $('notice').textContent = '';
    await loadState();
  } catch (error) {
    fail(error, action);
    if (error.message === '409' || error.message === '400') await loadState().catch(e => fail(e));
  } finally {
    pending = false;
    if (state) render(state);
  }
}
$('pair-form').onsubmit = event => {
  event.preventDefault();
  if (pending) return;
  const code = $('code').value.trim(); $('code').value = '';
  control('pair', undefined, { 'X-Pair-Code': code });
};
$('toggle').onclick = () => control(state?.paused ? 'resume' : 'pause');
$('skip').onclick = () => control('skip');
$('restart').onclick = () => control('seek', 0);
$('logout').onclick = () => control('logout');
$('seek').oninput = () => { if (!draggingSeek) seekTrack = state?.trackId; draggingSeek = true; $('elapsed').textContent = clock($('seek').value); };
$('seek').onchange = () => { const target = $('seek').value; draggingSeek = false; if (seekTrack === state?.trackId) control('seek', target); else if (state) render(state); seekTrack = null; };
$('seek').onblur = () => { draggingSeek = false; };
$('volume').oninput = () => { draggingVolume = true; $('volume-value').textContent = $('volume').value + '%'; };
$('volume').onchange = () => { const target = $('volume').value; draggingVolume = false; control('volume', target); };
$('volume').onblur = () => { draggingVolume = false; };
$('repeat').onchange = () => control('repeat', $('repeat').value);
setInterval(() => {
  if (mode === 'discord' && !$('room').hidden && !document.hidden) refresh();
}, 4000);
// Interpolate only between successful server snapshots; stop on pause or stale data.
setInterval(() => {
  if (mode !== 'discord' || !state || draggingSeek || pending || $('room').hidden) return;
  const elapsed = performance.now() - sampledAt;
  if (advancing && !state.paused && state.duration && elapsed < 8500) setTiming(state.position + elapsed);
}, 250);

// Local browser player: object URLs only, no network or Discord playback path.
const audio = $('audio');
let files = [], index = -1, objectUrl = null;
const allowedFile = file => file.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac|opus|webm)$/i.test(file.name);
function clearSource() {
  audio.pause(); audio.removeAttribute('src'); audio.load();
  if (objectUrl) URL.revokeObjectURL(objectUrl);
  objectUrl = null;
}
function localList() {
  $('local-count').textContent = files.length + (files.length === 1 ? ' file' : ' files');
  $('local-prev').disabled = index <= 0;
  $('local-next').disabled = index < 0 || index >= files.length - 1;
  $('local-clear').disabled = !files.length;
  $('local-repeat').disabled = !files.length;
  $('local-title').textContent = files[index]?.name || 'Choose an audio file';
  $('local-list').replaceChildren(...files.map((file, i) => {
    const item = document.createElement('li'), num = document.createElement('span'), button = document.createElement('button');
    num.className = 'num'; num.textContent = String(i + 1).padStart(2, '0');
    button.className = 'local-track'; button.type = 'button'; button.textContent = file.name;
    if (index === i) button.setAttribute('aria-current', 'true');
    button.onclick = () => choose(i, true); item.append(num, button); return item;
  }));
}
function choose(i, play = false) {
  if (!files[i]) return;
  clearSource(); index = i; objectUrl = URL.createObjectURL(files[i]);
  audio.src = objectUrl;
  $('local-notice').textContent = '';
  $('local-status').textContent = 'READY';
  localList();
  if (play) audio.play().catch(() => { $('local-notice').textContent = 'Press play, or choose a browser-supported audio format.'; });
}
$('local-files').onchange = event => {
  const selected = Array.from(event.target.files || []), added = selected.filter(allowedFile).slice(0, Math.max(0, 100 - files.length));
  files.push(...added);
  event.target.value = '';
  if (index < 0 && files.length) choose(0);
  else localList();
  if (added.length !== selected.length) $('local-notice').textContent = 'Some files were not audio or the 100-file limit was reached.';
};
$('local-prev').onclick = () => choose(index - 1, true);
$('local-next').onclick = () => choose(index + 1, true);
$('local-repeat').onclick = () => {
  audio.loop = !audio.loop; $('local-repeat').textContent = audio.loop ? 'Repeat on' : 'Repeat off';
  $('local-repeat').setAttribute('aria-pressed', String(audio.loop));
};
$('local-clear').onclick = () => { clearSource(); files = []; index = -1; localList(); $('local-notice').textContent = ''; $('local-status').textContent = 'READY'; };
audio.addEventListener('play', () => { $('local-art').classList.add('playing'); $('local-status').textContent = 'NOW PLAYING'; });
audio.addEventListener('pause', () => { $('local-art').classList.remove('playing'); $('local-status').textContent = index < 0 ? 'READY' : 'PAUSED'; });
audio.addEventListener('ended', () => { if (index + 1 < files.length) choose(index + 1, true); else $('local-status').textContent = 'FINISHED'; });
audio.addEventListener('error', () => { if (objectUrl) $('local-notice').textContent = 'This audio format is not supported by your browser.'; });
window.addEventListener('pagehide', event => { if (!event.persisted && objectUrl) URL.revokeObjectURL(objectUrl); });
localList(); refresh();
