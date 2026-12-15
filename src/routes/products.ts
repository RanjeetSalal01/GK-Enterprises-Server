import { Router } from 'express';
import { listProductsController } from '../controllers/catalogController';

const router = Router();
router.get('/', listProductsController);

export default router;
