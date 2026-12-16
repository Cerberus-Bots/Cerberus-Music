/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                           ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

// ==========================================
// 🎨 STARTUP WATERMARK
// ==========================================
// Prints an ASCII banner to the console when the bot starts.
// Called at the very bottom of bot.js (`printWatermark()`).

const status = "AUTOMATIC";
const botName = "Cerberus Music";
const Text = "LowTide Studios";
// NOTE: This version string is separate from package.json ("3.1"). Update
// both together if you want the banner and package metadata to match.
const version = "v1.5.1";

// Captured when this module is first required — effectively the bot's
// startup moment. Used below to show "Uptime" in seconds since boot.
const startTime = Date.now();

function printWatermark() {
  const uptimeInSeconds = ((Date.now() - startTime) / 1000).toFixed(2);

  // ANSI escape codes:
  //   \x1b[1m  = bold
  //   \x1b[36m = cyan foreground
  //   \x1b[0m  = reset
  console.log('\x1b[1m\x1b[36m╔════════════════════════════════════════════╗');
  console.log('\x1b[1m\x1b[36m║                                            ║');
  console.log(`\x1b[1m\x1b[36m            ${botName}     `);
  console.log(`\x1b[1m\x1b[36m            👑 Authorization : ${status}    `);
  console.log(`\x1b[1m\x1b[36m            💡 Version: ${version}`);
  console.log(`\x1b[1m\x1b[36m            📅 Uptime: ${uptimeInSeconds}s`);
  console.log(`\x1b[1m\x1b[36m            🚀 Powered by ${Text}`);
  console.log('\x1b[1m\x1b[36m║                                            ║');
  console.log('\x1b[1m\x1b[36m╚════════════════════════════════════════════╝\x1b[0m');
}

module.exports = {
  printWatermark,
};