import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware.js';
import * as statsController from '../controllers/statsController.js';

const router = Router();

router.use(requireAuth);
router.get('/', statsController.getStats);

export default router;
