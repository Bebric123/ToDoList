import { pool } from '../db.js';
import { logger } from '../logger.js';

export async function getStats(req, res) {
  try {
    const { rows } = await pool.query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE completed)::int AS completed,
         COUNT(*) FILTER (WHERE NOT completed)::int AS incomplete
       FROM tasks
       WHERE user_id = $1`,
      [req.userId]
    );
    res.json(rows[0]);
  } catch (err) {
    logger.error({ err }, 'getStats failed');
    res.status(500).json({ error: 'Не удалось получить статистику' });
  }
}
