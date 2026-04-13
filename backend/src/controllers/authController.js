import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { pool } from '../db.js';
import { logger } from '../logger.js';

const SALT_ROUNDS = 10;
const JWT_EXPIRES = '7d';

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function register(req, res) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !isValidEmail(email)) {
    return res.status(400).json({ error: 'Укажите корректный email' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Пароль не короче 6 символов' });
  }

  try {
    const password_hash = await bcrypt.hash(password, SALT_ROUNDS);
    const { rows } = await pool.query(
      `INSERT INTO users (email, password_hash)
       VALUES ($1, $2)
       RETURNING id, email, created_at`,
      [email, password_hash]
    );
    const user = rows[0];
    logger.info(
      { event: 'auth.register.ok', userId: user.id, email: user.email },
      'Регистрация: пользователь создан'
    );
    res.status(201).json({
      user: { id: user.id, email: user.email, created_at: user.created_at },
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Пользователь с таким email уже существует' });
    }
    logger.error({ event: 'auth.register.err', err }, 'register failed');
    res.status(500).json({ error: 'Не удалось зарегистрировать пользователя' });
  }
}

export async function login(req, res) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return res.status(400).json({ error: 'Укажите email и пароль' });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    logger.error('JWT_SECRET не задан');
    return res.status(500).json({ error: 'Ошибка конфигурации сервера' });
  }

  try {
    const { rows } = await pool.query(
      'SELECT id, email, password_hash, created_at FROM users WHERE email = $1',
      [email]
    );
    if (rows.length === 0) {
      logger.warn({ event: 'auth.login.fail_unknown_user', email }, 'Вход: пользователь не найден');
      return res.status(401).json({ error: 'Неверный email или пароль' });
    }
    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      logger.warn(
        { event: 'auth.login.fail_bad_password', userId: user.id, email },
        'Вход: неверный пароль'
      );
      return res.status(401).json({ error: 'Неверный email или пароль' });
    }

    const token = jwt.sign({ sub: user.id, email: user.email }, secret, { expiresIn: JWT_EXPIRES });
    logger.info(
      { event: 'auth.login.ok', userId: user.id, email: user.email },
      'Вход: выдан JWT'
    );
    res.json({
      token,
      user: { id: user.id, email: user.email, created_at: user.created_at },
    });
  } catch (err) {
    logger.error({ event: 'auth.login.err', err }, 'login failed');
    res.status(500).json({ error: 'Не удалось выполнить вход' });
  }
}
