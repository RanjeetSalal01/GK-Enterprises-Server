"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.storeInvoicePdf = storeInvoicePdf;
exports.streamInvoicePdf = streamInvoicePdf;
const node_crypto_1 = require("node:crypto");
const node_stream_1 = require("node:stream");
const promises_1 = require("node:stream/promises");
const mongoose_1 = __importDefault(require("mongoose"));
const models_1 = require("../models");
const HttpError_1 = require("../utils/HttpError");
const bucketName = 'invoicePdfs';
const maxPdfSize = 20 * 1024 * 1024;
const pdfSignature = Buffer.from('%PDF-');
class PdfInputValidator extends node_stream_1.Transform {
    hash = (0, node_crypto_1.createHash)('sha256');
    size = 0;
    initialBytes = Buffer.alloc(0);
    hasValidatedSignature = false;
    _transform(chunk, _encoding, callback) {
        this.size += chunk.length;
        if (this.size > maxPdfSize) {
            callback(new HttpError_1.HttpError(413, 'PDF exceeds the 20 MB upload limit.'));
            return;
        }
        this.hash.update(chunk);
        if (!this.hasValidatedSignature) {
            const combined = Buffer.concat([this.initialBytes, chunk]);
            if (combined.length < pdfSignature.length) {
                this.initialBytes = combined;
                callback();
                return;
            }
            if (!combined.subarray(0, pdfSignature.length).equals(pdfSignature)) {
                callback(new HttpError_1.HttpError(400, 'The uploaded file is not a valid PDF.'));
                return;
            }
            this.hasValidatedSignature = true;
            callback(null, combined);
            return;
        }
        callback(null, chunk);
    }
    _flush(callback) {
        if (!this.hasValidatedSignature) {
            callback(new HttpError_1.HttpError(400, 'The uploaded file is empty or not a valid PDF.'));
            return;
        }
        callback();
    }
}
function getBucket() {
    const database = mongoose_1.default.connection.db;
    if (!database) {
        throw new HttpError_1.HttpError(503, 'MongoDB is not connected.');
    }
    return new mongoose_1.default.mongo.GridFSBucket(database, { bucketName });
}
function buildPdfFileName(invoiceNumber) {
    const safeInvoiceNumber = invoiceNumber.replace(/[^A-Za-z0-9._-]/g, '_');
    return `invoice-${safeInvoiceNumber}.pdf`;
}
async function deleteFileIfPresent(bucket, fileId) {
    const fileExists = await bucket.find({ _id: fileId }).limit(1).hasNext();
    if (fileExists) {
        await bucket.delete(fileId);
    }
}
async function storeInvoicePdf(invoiceId, source, templateVersion) {
    const invoice = await models_1.InvoiceModel.findById(invoiceId).select('invoiceNumber pdf __v').exec();
    if (!invoice) {
        throw new HttpError_1.HttpError(404, 'Invoice not found.');
    }
    const bucket = getBucket();
    const fileName = buildPdfFileName(invoice.invoiceNumber);
    const validator = new PdfInputValidator();
    const uploadStream = bucket.openUploadStream(fileName, {
        metadata: {
            invoiceId: invoice._id,
            contentType: 'application/pdf',
            ...(templateVersion ? { templateVersion } : {}),
        },
    });
    try {
        await (0, promises_1.pipeline)(source, validator, uploadStream);
    }
    catch (error) {
        try {
            await uploadStream.abort();
        }
        catch (cleanupError) {
            console.error('Failed to clean up an incomplete GridFS upload:', cleanupError);
        }
        throw error;
    }
    const fileId = uploadStream.id;
    if (!fileId) {
        throw new Error('GridFS completed the upload without returning a file ID.');
    }
    const generatedAt = new Date();
    const pdf = {
        fileId,
        fileName,
        contentType: 'application/pdf',
        generatedAt,
        templateVersion,
        checksum: validator.hash.digest('hex'),
        status: 'ready',
    };
    try {
        const updateResult = await models_1.InvoiceModel.updateOne({ _id: invoice._id, __v: invoice.__v }, { $set: { pdf }, $inc: { __v: 1 } }, { runValidators: true }).exec();
        if (updateResult.matchedCount !== 1) {
            throw new HttpError_1.HttpError(409, 'Invoice changed while the PDF was being uploaded. Try again.');
        }
    }
    catch (error) {
        try {
            await deleteFileIfPresent(bucket, fileId);
        }
        catch (cleanupError) {
            console.error('Failed to remove an unreferenced GridFS PDF:', cleanupError);
        }
        throw error;
    }
    const previousFileId = invoice.pdf?.fileId;
    if (previousFileId && !previousFileId.equals(fileId)) {
        try {
            await deleteFileIfPresent(bucket, previousFileId);
        }
        catch (error) {
            console.error('Failed to remove the replaced GridFS PDF:', error);
        }
    }
    return pdf;
}
async function streamInvoicePdf(invoiceId, response) {
    const invoice = await models_1.InvoiceModel.findById(invoiceId).select('invoiceNumber pdf').exec();
    if (!invoice) {
        throw new HttpError_1.HttpError(404, 'Invoice not found.');
    }
    const pdf = invoice.pdf;
    if (!pdf?.fileId || pdf.status !== 'ready') {
        throw new HttpError_1.HttpError(404, 'PDF is not available for this invoice.');
    }
    const bucket = getBucket();
    const file = await bucket.find({ _id: pdf.fileId }).limit(1).next();
    if (!file || file.metadata?.invoiceId?.toString() !== invoice._id.toString()) {
        await models_1.InvoiceModel.updateOne({ _id: invoice._id, 'pdf.fileId': pdf.fileId }, { $set: { 'pdf.status': 'missing' } }).exec();
        throw new HttpError_1.HttpError(404, 'The stored PDF is missing.');
    }
    const fileName = buildPdfFileName(invoice.invoiceNumber);
    response.type('application/pdf');
    response.attachment(fileName);
    response.setHeader('Content-Length', file.length.toString());
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    await (0, promises_1.pipeline)(bucket.openDownloadStream(pdf.fileId), response);
}
