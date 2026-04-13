import pg from 'pg';
import dotenv from 'dotenv';
import { logger } from './logger.js';

dotenv.config();

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  logger.warn('DATABASE_URL не задан. Скопируйте .env.example в .env');
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  /** Дольше ждём установки TCP при медленном DNS/старте контейнера `db` */
  connectionTimeoutMillis: 15_000,
  max: 10,
});
