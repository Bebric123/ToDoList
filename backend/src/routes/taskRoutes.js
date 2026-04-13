import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import * as taskController from '../controllers/taskController.js';

const router = Router();

router.use(requireAuth);

router.get('/', taskController.listTasks);
router.post('/', taskController.createTask);
router.put('/:id', taskController.updateTask);
router.delete('/:id', taskController.deleteTask);

export default router;
