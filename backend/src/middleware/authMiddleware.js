import jwt from 'jsonwebtoken';
import { logger } from '../logger.js';

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Требуется авторизация' });
  }

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      logger.error('JWT_SECRET не задан');
      return res.status(500).json({ error: 'Ошибка конфигурации сервера' });
    }
    const payload = jwt.verify(token, secret);
    const userId = payload.sub;
    if (typeof userId !== 'number' && typeof userId !== 'string') {
      return res.status(401).json({ error: 'Недействительный токен' });
    }
    req.userId = Number(userId);
    if (!Number.isInteger(req.userId) || req.userId < 1) {
      return res.status(401).json({ error: 'Недействительный токен' });
    }
    next();
  } catch {
    return res.status(401).json({ error: 'Недействительный или просроченный токен' });
  }
}
