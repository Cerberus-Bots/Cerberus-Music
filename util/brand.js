// Website-matched Cerberus Music appearance. Keep semantic error colors separate.
const palette = Object.freeze({
  forest: '#06130e',
  forestRaised: '#10291e',
  forestEdge: '#16382a',
  mint: '#85f8ce',
  queue: '#70e6bd',
  audio: '#68d9b0',
  utility: '#d8ead5', // Moonlit forest accent for help and status
  text: '#effdf6',
  muted: '#a9c9b9',
  error: '#ff758f',
});
const color = (hex) => Number.parseInt(hex.slice(1), 16);
module.exports = { palette, color };
