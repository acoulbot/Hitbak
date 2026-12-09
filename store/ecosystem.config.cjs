// Replace only the existing TARGET app definition after inspecting pm2 describe.
// Never start this as a second copy against the same SQLite databases.
module.exports = {
  apps: [{
    name: process.env.TARGET_PM2_NAME || "tabakotop",
    cwd: __dirname,
    script: "server.mjs",
    node_args: "--import tsx",
    instances: 1,
    exec_mode: "fork",
    env: { NODE_ENV: "production", PORT: "3004" },
    kill_timeout: 30000,
    autorestart: true,
  }],
};
