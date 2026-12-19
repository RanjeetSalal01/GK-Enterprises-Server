import { isValidObjectId } from "mongoose";
import { InvoiceModel } from "../models/index.js";
import { createOrUpdateInvoice } from "../services/invoiceService.js";
import { HttpError } from "../utils/HttpError.js";
import { listQuery } from "../utils/listQuery.js";
import { generateInvoicePdf, InvoicePdfGenerationError, openInvoicePdf, } from "../services/invoicePdfService.js";
export const createAndUpdateInvoice = async (req, res) => {
    const isUpdate = typeof req.body?._id === "string" && req.body._id.length > 0;
    const invoice = await createOrUpdateInvoice(req.body, req.get("Idempotency-Key") ?? "");
    if (!invoice)
        throw new HttpError(500, "Invoice could not be saved.");
    return res.status(isUpdate ? 200 : 201).json({ success: true, data: invoice });
};
export const generateInvoicePdfController = async (req, res) => {
    const id = req.params.id;
    if (typeof id !== "string" || !isValidObjectId(id)) {
        throw new HttpError(400, "Invalid invoice id.");
    }
    try {
        const fileId = await generateInvoicePdf(id);
        return res.json({ success: true, data: { pdfFileId: fileId } });
    }
    catch (error) {
        if (!(error instanceof InvoicePdfGenerationError))
            throw error;
        console.error(`PDF generation failed for invoice ${id}:`, error.cause);
        return res.status(error.statusCode).json({
            success: false,
            error: error.message,
            invoiceId: id,
        });
    }
};
export const downloadInvoicePdf = async (req, res, next) => {
    const id = req.params.id;
    if (typeof id !== "string" || !isValidObjectId(id)) {
        throw new HttpError(400, "Invalid invoice id.");
    }
    const pdf = await openInvoicePdf(id);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${pdf.filename}"`);
    pdf.stream.on("error", next);
    pdf.stream.pipe(res);
};
export const getInvoices = async (req, res) => {
    const { filter, skip, limit } = listQuery(req, [
        "invoiceNumber",
        "buyerOrderNo",
        "destination",
    ]);
    const data = await InvoiceModel.find(filter)
        .populate("customer")
        .populate("productInfo.product")
        .sort({ invoiceDate: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean();
    return res.json({ success: true, data });
};
export const getInvoiceById = async (req, res) => {
    const { id } = req.params;
    if (!isValidObjectId(id))
        throw new HttpError(400, "Invalid invoice id.");
    const invoice = await InvoiceModel.findById(id)
        .populate("customer")
        .populate("productInfo.product")
        .lean();
    if (!invoice)
        throw new HttpError(404, "Invoice not found.");
    return res.json({ success: true, data: invoice });
};
export const deleteInvoice = async (req, res) => {
    const { id } = req.params;
    if (!isValidObjectId(id))
        throw new HttpError(400, "Invalid invoice id.");
    const invoice = await InvoiceModel.findOneAndUpdate({ _id: id, status: { $ne: "CANCELLED" } }, { $set: { status: "CANCELLED", cancelledAt: new Date() } }, { new: true, runValidators: true })
        .populate("customer")
        .populate("productInfo.product")
        .lean();
    if (invoice) {
        return res.json({
            success: true,
            message: "Invoice cancelled successfully.",
            data: invoice,
        });
    }
    const existing = await InvoiceModel.findById(id)
        .populate("customer")
        .populate("productInfo.product")
        .lean();
    if (!existing)
        throw new HttpError(404, "Invoice not found.");
    return res.json({
        success: true,
        message: "Invoice is already cancelled.",
        data: existing,
    });
};
