import { pool } from '../db.js';
import { logger } from '../logger.js';

const TASK_FIELDS = 'id, title, description, completed, created_at';

export async function listTasks(req, res) {
  try {
    const { rows } = await pool.query(
      `SELECT ${TASK_FIELDS} FROM tasks WHERE user_id = $1 ORDER BY id ASC`,
      [req.userId]
    );
    res.json(rows);
  } catch (err) {
    logger.error({ err }, 'listTasks failed');
    res.status(500).json({ error: 'Не удалось получить список задач' });
  }
}

export async function createTask(req, res) {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const description =
    typeof req.body?.description === 'string' ? req.body.description.trim() : '';

  if (!title) {
    return res.status(400).json({ error: 'Поле title обязательно' });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO tasks (title, description, user_id)
       VALUES ($1, $2, $3)
       RETURNING ${TASK_FIELDS}`,
      [title, description, req.userId]
    );
    const created = rows[0];
    logger.info(
      {
        event: 'task.create.ok',
        userId: req.userId,
        taskId: created.id,
        title: created.title,
      },
      'Задача: создана'
    );
    res.status(201).json(created);
  } catch (err) {
    logger.error({ err }, 'createTask failed');
    res.status(500).json({ error: 'Не удалось создать задачу' });
  }
}

export async function updateTask(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Некорректный id' });
  }

  const sets = [];
  const values = [];
  let p = 1;

  if (typeof req.body?.title === 'string') {
    const t = req.body.title.trim();
    if (!t) {
      return res.status(400).json({ error: 'Поле title не может быть пустым' });
    }
    sets.push(`title = $${p++}`);
    values.push(t);
  }
  if (typeof req.body?.description === 'string') {
    sets.push(`description = $${p++}`);
    values.push(req.body.description.trim());
  }
  if (typeof req.body?.completed === 'boolean') {
    sets.push(`completed = $${p++}`);
    values.push(req.body.completed);
  }

  if (sets.length === 0) {
    return res.status(400).json({
      error: 'Укажите хотя бы одно поле: title, description или completed',
    });
  }

  values.push(id, req.userId);

  try {
    const { rows, rowCount } = await pool.query(
      `UPDATE tasks SET ${sets.join(', ')} WHERE id = $${p} AND user_id = $${p + 1}
       RETURNING ${TASK_FIELDS}`,
      values
    );
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Задача не найдена' });
    }
    res.json(rows[0]);
  } catch (err) {
    logger.error({ err }, 'updateTask failed');
    res.status(500).json({ error: 'Не удалось обновить задачу' });
  }
}

export async function deleteTask(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Некорректный id' });
  }

  try {
    const { rowCount } = await pool.query('DELETE FROM tasks WHERE id = $1 AND user_id = $2', [
      id,
      req.userId,
    ]);
    if (rowCount === 0) {
      return res.status(404).json({ error: 'Задача не найдена' });
    }
    res.status(204).send();
  } catch (err) {
    logger.error({ err }, 'deleteTask failed');
    res.status(500).json({ error: 'Не удалось удалить задачу' });
  }
}
