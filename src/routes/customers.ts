import { Router } from 'express';
import { listCustomersController } from '../controllers/catalogController';

const router = Router();
router.get('/', listCustomersController);

export default router;
