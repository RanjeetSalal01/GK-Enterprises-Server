import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { readFile } from "node:fs/promises";
import mongoose from "mongoose";
import puppeteer from "puppeteer";
import { CompanyModel, CustomerModel, InvoiceModel, ProductModel } from "../models/index.js";
import { HttpError } from "../utils/HttpError.js";
const bucketName = "invoicePdfs";
const GridFSBucket = mongoose.mongo.GridFSBucket;
const moneyFormatter = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
});
const quantityFormatter = new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 3,
});
export class InvoicePdfGenerationError extends HttpError {
    invoiceId;
    cause;
    constructor(invoiceId, cause) {
        super(503, "Invoice was saved, but its PDF could not be generated.");
        this.invoiceId = invoiceId;
        this.name = "InvoicePdfGenerationError";
        this.cause = cause;
    }
}
function getDatabase() {
    const db = mongoose.connection.db;
    if (!db)
        throw new HttpError(503, "The database is not connected.");
    return db;
}
function getBucket() {
    return new GridFSBucket(getDatabase(), { bucketName });
}
async function deleteGridFsFile(fileId) {
    const db = getDatabase();
    await Promise.all([
        db.collection(`${bucketName}.files`).deleteOne({ _id: fileId }),
        db.collection(`${bucketName}.chunks`).deleteMany({ files_id: fileId }),
    ]);
}
function formatDate(value) {
    return new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        timeZone: "UTC",
    }).format(value);
}
function amountInWords(value) {
    const small = [
        "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
        "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
        "seventeen", "eighteen", "nineteen",
    ];
    const tens = [
        "", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety",
    ];
    const scales = ["", "thousand", "lakh", "crore", "arab", "kharab", "neel", "padma", "shankh"];
    const underThousand = (number) => {
        const words = [];
        if (number >= 100) {
            words.push(small[Math.floor(number / 100)], "hundred");
            number %= 100;
        }
        if (number >= 20) {
            words.push(tens[Math.floor(number / 10)]);
            number %= 10;
        }
        if (number > 0)
            words.push(small[number]);
        return words.join(" ");
    };
    let remainder = Math.max(0, Math.round(value));
    const groups = [];
    groups.push(remainder % 1000);
    remainder = Math.floor(remainder / 1000);
    while (remainder > 0) {
        groups.push(remainder % 100);
        remainder = Math.floor(remainder / 100);
    }
    const words = groups
        .map((group, index) => {
        if (group === 0)
            return "";
        const scale = scales[index];
        return [underThousand(group), scale].filter(Boolean).join(" ");
    })
        .filter(Boolean)
        .reverse();
    return `${words.join(" ") || "zero"} only`.replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function escapeHtml(value) {
    const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    };
    return String(value).replace(/[&<>"']/g, (character) => entities[character]);
}
function fillTemplate(template, values) {
    return template.replace(/\{\{([A-Z_]+)\}\}/g, (placeholder, key) => {
        const value = values[key];
        if (value === undefined)
            throw new Error(`Missing invoice template value: ${key}.`);
        return value;
    });
}
async function renderInvoicePdf(invoiceId) {
    const invoice = await InvoiceModel.findById(invoiceId).lean();
    if (!invoice)
        throw new HttpError(404, "Invoice not found.");
    const customerId = invoice.customer.toString();
    const productIds = [...new Set(invoice.productInfo.map((item) => item.product.toString()))];
    const [customer, products, company] = await Promise.all([
        CustomerModel.findById(customerId).lean(),
        ProductModel.find({ _id: { $in: productIds } }).lean(),
        CompanyModel.findOne({ singletonKey: "primary" }).lean(),
    ]);
    if (!customer)
        throw new HttpError(404, "Invoice customer was not found.");
    if (products.length !== productIds.length) {
        throw new HttpError(404, "One or more invoice products were not found.");
    }
    if (!company)
        throw new HttpError(404, "Company not found.");
    const productsById = new Map(products.map((product) => [product._id.toString(), product]));
    const [template, logo] = await Promise.all([
        readFile(new URL("../templates/invoice-alternative.html", import.meta.url), "utf8"),
        readFile(new URL("../templates/gke-logo.jpg", import.meta.url)),
    ]);
    const invoiceNotes = invoice.notes ?? [];
    const notes = invoiceNotes.length > 0 ? invoiceNotes : company.standardNotes ?? [];
    const items = invoice.productInfo.map((item) => {
        const product = productsById.get(item.product.toString());
        if (!product)
            throw new HttpError(404, "An invoice product was not found.");
        return [
            product.name,
            product.hsn ?? "-",
            `${item.gst}%`,
            product.partNumber ?? "-",
            quantityFormatter.format(item.quantity),
            item.unit,
            `₹ ${moneyFormatter.format(item.rate)}`,
            `₹ ${moneyFormatter.format(item.quantity * item.rate)}`,
        ];
    });
    const cellClasses = [
        "serial", "description", "hsn", "gst", "part-number", "quantity", "unit", "numeric", "numeric",
    ];
    const itemRows = items
        .map((item, index) => {
        const cells = [String(index + 1), ...item];
        return `<tr>${cells.map((value, cell) => `<td class="${cellClasses[cell]}">${escapeHtml(value)}</td>`).join("")}</tr>`;
    })
        .join("");
    const totals = [
        ["Gross total", invoice.taxableAmount - invoice.courierCharges],
        ["Courier charges", invoice.courierCharges],
        ["Taxable amount", invoice.taxableAmount],
        ["IGST", invoice.taxMode === "IGST" ? invoice.igstAmount : null],
        ["SGST", invoice.taxMode === "CGST_SGST" ? invoice.sgstAmount : null],
        ["CGST", invoice.taxMode === "CGST_SGST" ? invoice.cgstAmount : null],
        ["Rounded off", invoice.roundedOff],
        ["Bill amount", invoice.totalAmount],
    ];
    const totalRows = totals
        .map(([label, amount], index) => {
        const rowClass = index === totals.length - 1 ? "total-row total-row--grand" : "total-row";
        const value = amount === null ? "-" : `₹ ${moneyFormatter.format(amount)}`;
        return `<div class="${rowClass}"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`;
    })
        .join("");
    const replacements = {
        LOGO: escapeHtml(`data:image/jpeg;base64,${logo.toString("base64")}`),
        INVOICE_NUMBER: escapeHtml(invoice.invoiceNumber),
        INVOICE_DATE: escapeHtml(formatDate(invoice.invoiceDate)),
        ORDER_DATE: escapeHtml(invoice.buyerOrderDate ? formatDate(invoice.buyerOrderDate) : "-"),
        COMPANY_NAME: escapeHtml((company.name ?? "Company").toUpperCase()),
        BUSINESS_DESCRIPTION: escapeHtml(company.businessDescription ?? ""),
        COMPANY_ADDRESS: escapeHtml(company.address ?? ""),
        COMPANY_GSTIN: escapeHtml(company.gstin ?? "-"),
        COMPANY_PAN: escapeHtml(company.pan ?? "-"),
        CUSTOMER_NAME: escapeHtml(customer.name),
        CUSTOMER_ADDRESS: escapeHtml(customer.address ?? ""),
        CUSTOMER_GSTIN: escapeHtml(customer.gstin ?? "-"),
        CUSTOMER_PAN: escapeHtml(customer.pan ?? "-"),
        CUSTOMER_CONTACT: escapeHtml(customer.contactPerson ?? customer.phone ?? "-"),
        ORDER_NUMBER: escapeHtml(invoice.buyerOrderNo ?? "-"),
        EWAY_BILL_NUMBER: escapeHtml(invoice.eWayBillNo || "-"),
        TRANSPORTER: escapeHtml(invoice.transporter ?? "-"),
        DESTINATION: escapeHtml(invoice.destination ?? "-"),
        LR_NUMBER: escapeHtml(invoice.lrNo || "-"),
        BANK_NAME: escapeHtml(company.bankName ?? "-"),
        ACCOUNT_NUMBER: escapeHtml(company.accountNumber ?? "-"),
        BANK_BRANCH: escapeHtml(company.branch ?? "-"),
        BANK_IFSC: escapeHtml(company.ifsc ?? "-"),
        COMPANY_CITY: escapeHtml(company.city ?? "company"),
        AMOUNT_IN_WORDS: escapeHtml((invoice.amountInWords || amountInWords(invoice.totalAmount)).replace(/^Rupees\s+/i, "")),
        ITEM_ROWS: itemRows,
        TOTAL_ROWS: totalRows,
        NOTES: notes.map((note) => `<li>${escapeHtml(note)}</li>`).join(""),
    };
    const html = fillTemplate(template, replacements);
    const browser = await puppeteer.launch();
    try {
        const page = await browser.newPage();
        await page.setContent(html, { waitUntil: "load" });
        return Buffer.from(await page.pdf({
            format: "A4",
            printBackground: true,
            preferCSSPageSize: true,
        }));
    }
    finally {
        await browser.close();
    }
}
export async function generateInvoicePdf(invoiceId, force = false) {
    const invoice = await InvoiceModel.findById(invoiceId)
        .select("invoiceNumber pdfFileId pdfVersion pdfFileVersion")
        .lean();
    if (!invoice)
        throw new HttpError(404, "Invoice not found.");
    const pdfVersion = invoice.pdfVersion ?? 0;
    const existingFileId = invoice.pdfFileId;
    const pdfIsCurrent = existingFileId &&
        (invoice.pdfFileVersion ?? (invoice.pdfVersion === undefined ? 0 : -1)) === pdfVersion;
    if (!force && pdfIsCurrent) {
        const file = await getDatabase()
            .collection(`${bucketName}.files`)
            .findOne({ _id: existingFileId });
        if (file)
            return existingFileId;
    }
    let newFileId;
    try {
        const pdf = await renderInvoicePdf(invoiceId);
        const upload = getBucket().openUploadStream(`${invoice.invoiceNumber}.pdf`, {
            metadata: { invoiceId, pdfVersion },
        });
        const uploadedFileId = upload.id;
        newFileId = uploadedFileId;
        await pipeline(Readable.from([pdf]), upload);
        const versionCondition = invoice.pdfVersion === undefined
            ? { pdfVersion: { $exists: false } }
            : { pdfVersion };
        const fileCondition = existingFileId
            ? { pdfFileId: existingFileId }
            : { pdfFileId: { $exists: false } };
        const result = await InvoiceModel.updateOne({ _id: invoice._id, ...versionCondition, ...fileCondition }, { $set: { pdfFileId: uploadedFileId, pdfFileVersion: pdfVersion } });
        if (result.matchedCount !== 1) {
            throw new HttpError(409, "Invoice changed while its PDF was being generated.");
        }
        if (existingFileId && !existingFileId.equals(uploadedFileId)) {
            try {
                await deleteGridFsFile(existingFileId);
            }
            catch (error) {
                console.error(`Failed to remove replaced PDF for invoice ${invoiceId}:`, error);
            }
        }
        return uploadedFileId;
    }
    catch (error) {
        if (newFileId) {
            try {
                await deleteGridFsFile(newFileId);
            }
            catch (cleanupError) {
                throw new InvoicePdfGenerationError(invoiceId, new AggregateError([error, cleanupError], "PDF generation and cleanup both failed."));
            }
        }
        throw new InvoicePdfGenerationError(invoiceId, error);
    }
}
export async function openInvoicePdf(invoiceId) {
    const invoice = await InvoiceModel.findById(invoiceId)
        .select("invoiceNumber pdfFileId pdfVersion pdfFileVersion")
        .lean();
    if (!invoice)
        throw new HttpError(404, "Invoice not found.");
    const pdfVersion = invoice.pdfVersion ?? 0;
    const fileVersion = invoice.pdfFileVersion ?? (invoice.pdfVersion === undefined ? 0 : -1);
    if (!invoice.pdfFileId || fileVersion !== pdfVersion) {
        throw new HttpError(409, "Invoice PDF is not ready. Retry PDF generation.");
    }
    const file = await getDatabase()
        .collection(`${bucketName}.files`)
        .findOne({ _id: invoice.pdfFileId });
    if (!file)
        throw new HttpError(404, "Invoice PDF file was not found.");
    return {
        filename: `${invoice.invoiceNumber.replace(/[^\w.-]/g, "_")}.pdf`,
        stream: getBucket().openDownloadStream(invoice.pdfFileId),
    };
}
