import { Router } from "express";
import {
  createAndUpdateInvoice,
  deleteInvoice,
  downloadInvoicePdf,
  generateInvoicePdfController,
  getInvoiceById,
  getInvoices,
} from "../controllers/invoiceController.ts";

const router = Router();

router.get("/getInvoices", getInvoices);
router.get("/getInvoiceById/:id", getInvoiceById);
router.delete("/deleteInvoice/:id", deleteInvoice);
router.post("/createAndUpdateInvoice", createAndUpdateInvoice);
router.post("/generateInvoicePdf/:id", generateInvoicePdfController);
router.get("/downloadInvoicePdf/:id", downloadInvoicePdf);

export default router;
