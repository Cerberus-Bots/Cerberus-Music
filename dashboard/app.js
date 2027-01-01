'use strict';
const $ = id => document.getElementById(id);
const clock = ms => Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');
let busy = false;
async function api(action, headers = {}) {
  const result = await fetch('/api/' + action, {
    method: 'POST', headers: { 'X-Cerberus': '1', ...headers }, signal: AbortSignal.timeout(8000),
  });
  if (!result.ok) throw Error(String(result.status));
  return result.json();
}
function render(state) {
  $('guild').textContent = state.guild;
  $('channel').textContent = state.channel || 'Voice channel';
  $('status').textContent = !state.title ? 'IDLE' : state.paused ? 'PAUSED' : 'NOW PLAYING';
  $('title').textContent = state.title || 'Ready for music';
  $('artist').textContent = state.artist || '';
  const progress = document.querySelector('progress');
  progress.max = state.duration || 1;
  progress.value = state.duration ? state.position || 0 : 0;
  $('time').textContent = state.duration ? clock(state.position || 0) + ' / ' + clock(state.duration) : state.title ? 'Live' : '';
  $('toggle').textContent = state.paused ? 'Resume' : 'Pause';
  $('skip').disabled = $('toggle').disabled = !state.title;
  $('count').textContent = 'UP NEXT · ' + state.count;
  document.querySelector('ol').replaceChildren(...state.queue.map(title => {
    const item = document.createElement('li');
    item.textContent = title;
    return item;
  }));
  $('hint').textContent = state.count > 25 ? 'Showing the next 25 tracks.' : 'Use /play in Discord to add a track.';
}
async function update(action, headers) {
  if (busy) return;
  busy = true;
  try {
    if (action) await api(action, headers);
    if (action === 'logout') return location.reload();
    render(await api('state'));
    if ($('room').hidden) {
      api('release').then(data => {
        $('version').textContent = 'Running v' + data.version + ' · Latest stable: ' + (data.latest || 'unavailable');
      }).catch(() => { $('version').textContent = 'Release lookup unavailable'; });
    }
    $('room').hidden = false;
    $('login').hidden = true;
    $('notice').textContent = '';
  } catch (error) {
    if (error.message === '401') {
      $('notice').textContent = action || !$('room').hidden ? 'Run /dashboard in the same voice channel for a fresh code.' : '';
      $('room').hidden = true;
      $('login').hidden = false;
    } else {
      $('notice').textContent = error.message === '409' ? 'Wait a moment before the next control.' : 'Could not reach the player. Try again.';
    }
  } finally { busy = false; }
}
document.querySelector('form').onsubmit = event => {
  event.preventDefault();
  if (busy) return;
  const code = $('code').value.trim();
  $('code').value = '';
  update('pair', { 'X-Pair-Code': code });
};
$('toggle').onclick = () => update($('toggle').textContent.toLowerCase());
$('skip').onclick = () => update('skip');
$('logout').onclick = () => update('logout');
setInterval(() => { if (!$('room').hidden && !document.hidden) update(); }, 4000);
update();
