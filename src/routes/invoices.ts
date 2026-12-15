import { Router } from 'express';
import {
  cancelInvoiceController,
  createInvoiceController,
  getInvoiceController,
  listInvoicesController,
  previewInvoiceController,
  reviseInvoiceController,
} from '../controllers/invoiceController';

const router = Router();

router.post('/preview', previewInvoiceController);
router.post('/', createInvoiceController);
router.get('/', listInvoicesController);
router.get('/:invoiceId', getInvoiceController);
router.post('/:invoiceId/revisions', reviseInvoiceController);
router.patch('/:invoiceId/cancel', cancelInvoiceController);

export default router;
