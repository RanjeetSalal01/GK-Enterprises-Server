import { createInvoiceService, getInvoicesService, } from "../services/invoiceService.js";
export const createInvoice = async (req, res) => {
    try {
        const key = req.get("Idempotency-Key");
        if (!key) {
            return res.status(400).json({
                message: "Idempotency-Key header is required.",
            });
        }
        const invoice = await createInvoiceService(req.body, key);
        return res.status(201).json({
            message: "Invoice created successfully.",
            invoice,
        });
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "Something went wrong.";
        const status = [
            "Invoice number already exists.",
            "Idempotency key was already used with different invoice details.",
        ].includes(message)
            ? 409
            : 400;
        return res.status(status).json({ message });
    }
};
export const getInvoices = async (req, res) => {
    try {
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;
        const result = await getInvoicesService(page, limit);
        return res.status(200).json(result);
    }
    catch {
        return res.status(500).json({
            message: "Unable to fetch invoices.",
        });
    }
};
