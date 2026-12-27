const website = require('./website');
// Cerberus Music • shared track-start, /np and /grab artwork
const { AttachmentBuilder, EmbedBuilder } = require('discord.js');
const { createCanvas, loadImage } = require('canvas');
const { palette } = require('./brand');

const emblem = new (require('canvas').Image)();
emblem.src = require('node:fs').readFileSync(require.resolve('../pics/cerberus-music.png'));

function clock(ms) {
  const seconds = Math.floor(Math.max(0, Number(ms) || 0) / 1000);
  const mins = Math.floor(seconds / 60);
  const two = (n) => String(n).padStart(2, '0');
  return (mins >= 60 ? Math.floor(mins / 60) + ':' + two(mins % 60) : mins) + ':' + two(seconds % 60);
}

function clean(text, fallback) {
  return (
    String(text || '')
      .replace(/\s+/g, ' ')
      .trim() || fallback
  );
}

async function artwork(info) {
  // Only download raster thumbnails from known music CDNs.
  const signal = AbortSignal.timeout(2400);
  try {
    const src = await Promise.race([
      Promise.resolve(info.thumbnail || info.artworkUrl),
      new Promise((resolve) => signal.addEventListener('abort', () => resolve(null), { once: true })),
    ]);
    if (!src) return null;
    const url = new URL(src);
    const hosts = [
      'ytimg.com',
      'scdn.co',
      'sndcdn.com',
      'mzstatic.com',
      'dzcdn.net',
      'tidal.com',
      'ggpht.com',
      'googleusercontent.com',
    ];
    if (
      url.protocol !== 'https:' ||
      url.port ||
      !hosts.some((h) => url.hostname === h || url.hostname.endsWith('.' + h))
    )
      return null;
    const res = await fetch(url, { signal, redirect: 'error' });
    if (!res.ok || !/^image\/(jpeg|png|webp)\b/i.test(res.headers.get('content-type') || '')) {
      await res.body?.cancel();
      return null;
    }
    let bytes = 0;
    const chunks = [];
    for await (const chunk of res.body) {
      bytes += chunk.length;
      if (bytes > 4000000) return null;
      chunks.push(chunk);
    }
    const data = Buffer.concat(chunks);
    if (!(
      data.readUInt16BE(0) === 0xffd8 ||
      data.readUInt32BE(0) === 0x89504e47 ||
      data.toString('ascii', 8, 12) === 'WEBP'
    ))
      return null;
    return await loadImage(data);
  } catch {
    return null;
  }
}

function render({ title, artist, duration, elapsed, live, status, source }, cover) {
  const canvas = createCanvas(1100, 360);
  const c = canvas.getContext('2d');
  function gradient(x, end, colors) {
    const g = c.createLinearGradient(x, 0, end, 0);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function box(x, y, w, h, r, color) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = color;
    c.fill();
  }
  function label(value, x, y, size, color, width, weight = 'bold') {
    c.font = weight + ' ' + size + 'px "DejaVu Sans", sans-serif';
    c.fillStyle = color;
    let str = String(value);
    if (c.measureText(str).width > width) {
      const chars = Array.from(str).slice(0, 150);
      while (chars.length && c.measureText(chars.join('') + '…').width > width) chars.pop();
      str = chars.join('') + '…';
    }
    c.fillText(str, x, y);
  }
  const accent = gradient(360, 1050, [palette.mint, palette.queue, palette.audio]);
  box(0, 0, 1100, 360, 26, gradient(0, 1100, [palette.forestEdge, palette.forestRaised, palette.forest]));
  c.save();
  box(30, 30, 300, 300, 22, gradient(30, 330, [palette.forestEdge, palette.forest]));
  c.clip();
  if (cover) {
    const s = Math.min(cover.width, cover.height);
    c.drawImage(cover, (cover.width - s) / 2, (cover.height - s) / 2, s, s, 30, 30, 300, 300);
  } else {
    for (let i = 0; i < 21; i++) {
      c.beginPath();
      c.arc(180, 180, 132 - i * 4, 0, Math.PI * 2);
      c.fillStyle = i === 0 ? palette.forest : 'transparent';
      c.fill();
      c.strokeStyle = '#90dac035';
      c.stroke();
    }
    c.beginPath();
    c.arc(180, 180, 49, 0, Math.PI * 2);
    c.fillStyle = palette.mint;
    c.fill();
    label('♫', 156, 196, 44, palette.forest, 60);
  }
  c.restore();
  // Aurora lines sit behind the controls and never obscure the title.
  c.save();
  c.beginPath();
  c.roundRect(0, 0, 1100, 360, 26);
  c.clip();
  for (let i = 0; i < 17; i++) {
    c.beginPath();
    c.moveTo(338, 318 + i * 4);
    c.bezierCurveTo(590, 436 - i * 4, 820, 262 + i * 7, 1120, 356 - i * 2);
    c.strokeStyle = accent;
    c.globalAlpha = 0.22;
    c.stroke();
  }
  c.restore();
  c.drawImage(emblem, 368, 36, 44, 44);
  label('CERBERUS  /  MUSIC', 420, 67, 20, palette.mint, 330);
  box(822, 36, 232, 44, 22, palette.forestRaised);
  box(840, 53, 10, 10, 5, palette.mint);
  label(status, 862, 65, 18, palette.mint, 182);
  label(title, 367, 143, 46, '#ffffff', 686);
  label(artist, 370, 188, 29, palette.muted, 685, 'normal');
  const fraction = live ? 1 : duration ? Math.min(1, elapsed / duration) : 0;
  for (let i = 0; i < 98; i++) {
    const h = 7 + Math.abs(Math.sin(i * 1.72) * Math.cos(i * 0.18)) * 33;
    box(370 + i * 7, 242 - h / 2, 4, h, 2, i < 98 * fraction ? accent : palette.forestEdge);
  }
  if (!live && duration) {
    const x = 372 + fraction * 679;
    c.save();
    c.shadowColor = palette.mint;
    c.shadowBlur = 14;
    box(x - 2, 216, 4, 52, 2, '#ffffff');
    box(x - 5, 212, 10, 10, 5, '#ffffff');
    c.restore();
  }
  label(live ? 'LIVE' : clock(elapsed), 370, 307, 22, palette.text, 170);
  label(source, 587, 307, 18, palette.muted, 295);
  const end = live ? 'ON AIR' : duration ? clock(duration) : '—';
  c.font = 'bold 22px "DejaVu Sans", sans-serif';
  label(end, 1054 - c.measureText(end).width, 307, 22, palette.text, 170);
  return canvas.toBuffer('image/png');
}

async function musicCard(player, track, saved = false) {
  const info = track.info;
  const title = clean(
    String(info.title || '').replace(
      /[[(](?:official (?:music video|audio|video|lyric video)|lyrics|visualizer)[\])]/gi,
      '',
    ),
    info.title || 'Untitled',
  );
  const artist = clean(String(info.author || '').replace(/\s*- Topic$/i, ''), 'Unknown artist');
  const live = !!info.isStream;
  const duration = Math.max(0, Number(info.length) || 0);
  const cover = await artwork(info);
  const elapsed = Math.max(0, Math.min(Number(player.position) || 0, duration || Infinity));
  const status = saved ? 'SAVED TRACK' : player.paused ? 'PAUSED' : live ? 'LIVE STREAM' : 'NOW PLAYING';
  const source = clean(info.sourceName, 'Cerberus Music').toUpperCase();
  const id = info.requester?.id || info.requester;
  const embed = new EmbedBuilder().setColor(palette.mint);
  if (typeof info.uri === 'string' && /^https?:\/\/[^\s<>]+$/i.test(info.uri) && info.uri.length < 1000)
    embed.setDescription(
      '[Open track ↗](' + info.uri.replaceAll('(', '%28').replaceAll(')', '%29') + ')',
    );
  if (!saved && /^\d{16,22}$/.test(String(id)))
    embed.setDescription(
      [embed.data.description, 'Requested by <@' + id + '>'].filter(Boolean).join('   •   '),
    );
  embed.setAuthor({ url: website, name: saved ? 'Cerberus Music   /   Saved track' : 'Cerberus Music   /   Player' });
  if (!saved) {
    const details = [];
    if (Number.isFinite(player.volume))
      details.push({ name: '🔊 Volume', value: player.volume + '%', inline: true });
    if (player.loop)
      details.push({
        name: '🔁 Repeat',
        value: { none: 'Off', track: 'Track', queue: 'Queue' }[player.loop] || String(player.loop),
        inline: true,
      });
    if (Number.isInteger(player.queue?.length))
      details.push({ name: '🎧 Up next', value: String(player.queue.length), inline: true });
    if (details.length) embed.addFields(...details);
  }
  embed
    .setFooter({ text: require('./presentation').footer(saved ? 'Saved privately' : '/np to refresh') })
    .setTimestamp();
  const files = [];
  try {
    const png = render({ title, artist, duration, elapsed, live, status, source }, cover);
    files.push(
      new AttachmentBuilder(png, {
        name: 'cerberus.png',
        description: (status + ' • ' + title + ' — ' + artist).slice(0, 900),
      }),
    );
    embed.setImage('attachment://cerberus.png');
  } catch (error) {
    console.warn('[Cerberus] Using text card:', error.message);
    embed
      .setTitle(title.slice(0, 240))
      .setAuthor({ url: website, name: 'Cerberus Music   /   ' + status })
      .setFooter({ text: require('./presentation').footer(artist.slice(0, 240)) });
  }
  return { embeds: [embed], files, allowedMentions: { parse: [] } };
}
module.exports = { musicCard, clock };
