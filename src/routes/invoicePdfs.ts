import { Router } from 'express';
import {
  downloadInvoicePdfController,
  generateInvoicePdfController,
  uploadInvoicePdfController,
} from '../controllers/invoicePdfController';

const router = Router();

router.put('/:invoiceId/pdf', uploadInvoicePdfController);
router.get('/:invoiceId/pdf', downloadInvoicePdfController);
router.post('/:invoiceId/regenerate-pdf', generateInvoicePdfController);
router.post('/:invoiceId/pdf/generate', generateInvoicePdfController);

export default router;
