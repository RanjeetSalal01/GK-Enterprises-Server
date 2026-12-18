import { Router } from "express";
import {
  createAndUpdateInvoice,
  deleteInvoice,
  getInvoiceById,
  getInvoices,
} from "../controllers/invoiceController.ts";

const router = Router();

router.get("/getInvoices", getInvoices);
router.get("/getInvoiceById/:id", getInvoiceById);
router.delete("/deleteInvoice/:id", deleteInvoice);
router.post("/createAndUpdateInvoice", createAndUpdateInvoice);

export default router;
