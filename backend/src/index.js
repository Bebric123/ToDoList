import 'dotenv/config';
import dns from 'node:dns';
import { lookup } from 'node:dns/promises';
import { URL } from 'node:url';
import express from 'express';
import cors from 'cors';
import pinoHttp from 'pino-http';
import { pool } from './db.js';
import { logger } from './logger.js';

dns.setDefaultResultOrder('ipv4first');

function pgHostFromDatabaseUrl() {
  const u = process.env.DATABASE_URL;
  if (!u) return 'localhost';
  try {
    return new URL(u).hostname;
  } catch {
    return 'localhost';
  }
}

/** На Docker Desktop имя `db` часто кратко отдаёт EAI_AGAIN — ждём стабильного DNS до pool.query */
async function waitForPgHostname(maxMs = 120_000) {
  const host = pgHostFromDatabaseUrl();
  if (host === 'localhost' || host === '127.0.0.1') return;
  const deadline = Date.now() + maxMs;
  let attempt = 0;
  while (Date.now() < deadline) {
    attempt += 1;
    try {
      await lookup(host);
      logger.info({ host, attempt }, 'DNS для хоста PostgreSQL готов');
      return;
    } catch (e) {
      logger.warn(
        { err: e.message, code: e.code, host, attempt },
        'DNS PostgreSQL (ожидание перед подключением)…'
      );
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw new Error(`DNS: за ${maxMs} мс не удалось разрешить ${host}`);
}
import authRoutes from './routes/authRoutes.js';
import taskRoutes from './routes/taskRoutes.js';
import statsRoutes from './routes/statsRoutes.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json());

app.use(
  pinoHttp({
    logger,
    autoLogging: true,
    customLogLevel(_req, res, err) {
      if (res.statusCode >= 500 || err) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
  })
);

app.use('/auth', authRoutes);
app.use('/tasks', taskRoutes);
app.use('/stats', statsRoutes);

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

async function waitForDb(maxAttempts = 90) {
  let delayMs = 500;
  for (let i = 1; i <= maxAttempts; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (e) {
      const code = e?.code || e?.cause?.code;
      // Неверный пароль / не та БД — бессмысленно крутить 90 попыток (часто host.docker.internal → чужой Postgres).
      if (code === '28P01') {
        logger.fatal(
          { code },
          'PostgreSQL отклонил пароль (28P01). Проверьте DATABASE_URL и что на :5432 тот экземпляр, куда вы целитесь.'
        );
        process.exit(1);
      }
      logger.warn(
        { err: e.message, code, attempt: i, nextDelayMs: delayMs },
        'PostgreSQL недоступен, повтор…'
      );
      await new Promise((r) => setTimeout(r, delayMs));
      delayMs = Math.min(Math.floor(delayMs * 1.4), 5000);
    }
  }
  throw new Error('Не удалось подключиться к PostgreSQL');
}

async function start() {
  try {
    await waitForPgHostname();
    await waitForDb();
    logger.info('Подключение к PostgreSQL установлено');
  } catch (e) {
    logger.fatal(e, 'Ошибка старта: база данных');
    process.exit(1);
  }

  // 0.0.0.0 — иначе в Docker по умолчанию может слушаться только loopback,
  // healthcheck из того же контейнера ок, а nginx из `web` — нет → пустой ответ с хоста.
  app.listen(PORT, '0.0.0.0', () => {
    logger.info({ port: PORT, host: '0.0.0.0' }, 'HTTP-сервер запущен');
  });
}

start();
