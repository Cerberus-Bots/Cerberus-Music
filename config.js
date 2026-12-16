/*
╔════════════════════════════════════════════════════════════════════════╗
║                                                                        ║
║  ## Created by LowTideCoder!                                           ║
║                                                                        ║
╚════════════════════════════════════════════════════════════════════════╝
*/

module.exports = {
  setupFilePath: './commands/setup.json',
  commandsDir: './commands',  
  embedColor: "#9b59b6",
  musicardTheme:"themes5", 
  activityName: "/help | cerberusmusic.org",
  activityType: "LISTENING",  
  SupportServer: "https://discord.gg/4F7Qx7NhN",
  CheckmarkIcon: "https://cdn-icons-png.flaticon.com/512/8832/8832119.png",
  MusicIcon:"https://cdn.discordapp.com/avatars/1580603865265344624/928a8e6a1a52b3d39e922a8a7c384bfd.png?size=1024",
  embedTimeout: 5,  
  errorLog: "", 
  TOKEN: process.env.TOKEN,
  OWNER_ID: process.env.OWNER_ID,

  // Lavalink Server Details
  nodes: [
    {
      name: "Name",
      host: "localhost",
      port: 2336,
      password: "password",
      secure: false,
      reconnectTimeout: 5000,
      reconnectTries: Infinity
    },
  ]
}