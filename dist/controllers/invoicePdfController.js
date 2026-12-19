"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadInvoicePdfController = uploadInvoicePdfController;
exports.downloadInvoicePdfController = downloadInvoicePdfController;
exports.generateInvoicePdfController = generateInvoicePdfController;
const invoicePdfGenerator_1 = require("../services/invoicePdfGenerator");
const invoicePdfStorage_1 = require("../services/invoicePdfStorage");
const HttpError_1 = require("../utils/HttpError");
const requestValidation_1 = require("../utils/requestValidation");
function parseTemplateVersion(request) {
    const templateVersion = request.header('x-pdf-template-version')?.trim();
    if (templateVersion && !/^[A-Za-z0-9._-]{1,64}$/.test(templateVersion)) {
        throw new HttpError_1.HttpError(400, 'X-PDF-Template-Version must be at most 64 safe characters.');
    }
    return templateVersion;
}
async function uploadInvoicePdfController(request, response) {
    const invoiceId = (0, requestValidation_1.parseMongoId)(request.params.invoiceId, 'invoiceId');
    if (!request.is('application/pdf')) {
        throw new HttpError_1.HttpError(415, 'Content-Type must be application/pdf.');
    }
    const contentLength = request.header('content-length');
    if (contentLength !== undefined) {
        if (!/^\d+$/.test(contentLength)) {
            throw new HttpError_1.HttpError(400, 'Content-Length is invalid.');
        }
        if (Number(contentLength) > 20 * 1024 * 1024) {
            throw new HttpError_1.HttpError(413, 'PDF exceeds the 20 MB upload limit.');
        }
    }
    const pdf = await (0, invoicePdfStorage_1.storeInvoicePdf)(invoiceId, request, parseTemplateVersion(request));
    response.status(200).json({ pdf });
}
async function downloadInvoicePdfController(request, response) {
    const invoiceId = (0, requestValidation_1.parseMongoId)(request.params.invoiceId, 'invoiceId');
    await (0, invoicePdfStorage_1.streamInvoicePdf)(invoiceId, response);
}
async function generateInvoicePdfController(request, response) {
    const invoiceId = (0, requestValidation_1.parseMongoId)(request.params.invoiceId, 'invoiceId');
    const pdf = await (0, invoicePdfGenerator_1.generateAndStoreInvoicePdf)(invoiceId);
    response.status(201).json({ pdf });
}
