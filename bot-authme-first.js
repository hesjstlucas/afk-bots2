const mineflayer = require('mineflayer');

// ── CONFIG ────────────────────────────────────────────────
const HOST      = process.env.HOST      || 'your-server.minehut.gg';
const PORT      = parseInt(process.env.PORT || '25565');
const VERSION   = process.env.VERSION   || '1.21.4';
const AUTH      = process.env.AUTH      || 'offline';
const PREFIX    = process.env.PREFIX    || 'afk';
const COUNT     = parseInt(process.env.COUNT || '40');
const JOIN_GAP  = parseInt(process.env.JOIN_GAP || '1500');
const IDLE_MIN  = parseInt(process.env.IDLE_MIN || '45000');
const IDLE_MAX  = parseInt(process.env.IDLE_MAX || '90000');
// ───────────────────────────────────────────────────────────

const bots = new Map();

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function makeBot(index) {
  const username = `${PREFIX}${index}`;
  const opts = {
    host: HOST,
    port: PORT,
    username: username,
    version: VERSION,
    auth: AUTH,
    hideErrors: true,
  };

  const bot = mineflayer.createBot(opts);
  bots.set(username, bot);

  bot.once('spawn', () => {
    console.log(`[${username}] spawned`);
    scheduleIdle(bot);
  });

  bot.on('kicked', (reason) => {
    let msg = reason;
    try {
      const parsed = typeof reason === 'string' ? JSON.parse(reason) : reason;
      msg = parsed.toString ? parsed.toString() : JSON.stringify(parsed);
    } catch (e) {
      msg = String(reason);
    }
    console.log(`[${username}] kicked: ${msg}`);
    scheduleReconnect(index);
  });

  bot.on('end', () => {
    console.log(`[${username}] ended`);
    bots.delete(username);
    scheduleReconnect(index);
  });

  bot.on('error', (err) => {
    console.log(`[${username}] error: ${err.message}`);
  });

  bot.on('death', () => {
    try { bot.respawn(); } catch (e) { /* ignore */ }
  });

  return bot;
}

function scheduleIdle(bot) {
  const timeout = rand(IDLE_MIN, IDLE_MAX);
  setTimeout(() => {
    if (!bot || !bot._client || bot._client.state !== 'play') {
      scheduleIdle(bot);
      return;
    }
    try {
      const yaw = (Math.random() - 0.5) * Math.PI;
      const pitch = (Math.random() - 0.5) * (Math.PI / 2);
      bot.look(yaw, pitch);

      if (Math.random() < 0.2) {
        bot.setControlState('jump', true);
        setTimeout(() => {
          try { bot.setControlState('jump', false); } catch (e) { /* ignore */ }
        }, 100);
      }
    } catch (e) {
      // ignore
    }
    scheduleIdle(bot);
  }, timeout);
}

function scheduleReconnect(index) {
  const delay = rand(8000, 20000);
  setTimeout(() => {
    console.log(`[afk${index}] reconnecting in ${delay}ms`);
    makeBot(index);
  }, delay);
}

// ── START ────────────────────────────────────────────────
console.log(`Starting ${COUNT} idle bots -> ${HOST}:${PORT} (${VERSION}, auth=${AUTH})`);
for (let i = 0; i < COUNT; i++) {
  setTimeout(() => makeBot(i), i * JOIN_GAP);
}

// ── SHUTDOWN ─────────────────────────────────────────────
function shutdown() {
  console.log('shutting down');
  for (const [name, bot] of bots) {
    try { bot.quit('shutdown'); } catch (e) { /* ignore */ }
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
process.on('uncaughtException', (e) => console.error('uncaught', e.message));
process.on('unhandledRejection', (e) => console.error('unhandled', e));