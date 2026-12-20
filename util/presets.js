const { Filters } = require('riffy');

// Replace the entire preset in one Lavalink update so effects cannot stack.
const presets = {
  clear: {},
  nightcore: { timescale: { speed: 1.2, pitch: 1.2, rate: 1 } },
  bassboost: { equalizer: [0, 1, 2].map((band) => ({ band, gain: 0.6 })) },
  '8d': { rotation: { rotationHz: 0.2 } },
  slowmo: { timescale: { speed: 0.8, pitch: 0.8, rate: 1 }, tremolo: { frequency: 2, depth: 0.5 } },
  chipmunk: { timescale: { speed: 1.5, pitch: 1.5, rate: 1 } },
  karaoke: { karaoke: { level: 1, monoLevel: 1, filterBand: 220, filterWidth: 100 } },
  soft: { lowPass: { smoothing: 20 } },
  earrape: { volume: 5 },
};

async function applyPreset(player, type) {
  if (!Object.hasOwn(presets, type)) throw new Error('Unknown audio filter');
  const filters = new Filters(player, presets[type]);
  await filters.updateFilters();
  player.filters = filters;
  player.preset = type;
}

module.exports = { applyPreset, presets };
