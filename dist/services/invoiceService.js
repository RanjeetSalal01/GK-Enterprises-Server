import { createHash } from "node:crypto";
import mongoose, { isValidObjectId } from "mongoose";
import { Decimal } from "decimal.js";
import { z } from "zod";
import { CompanyModel, CustomerModel, InvoiceModel, ProductModel } from "../models/index.js";
import { HttpError } from "../utils/HttpError.js";
import { toPaise, toRupees } from "../utils/money.js";
const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const ZERO = new Decimal(0);
const objectId = z.string().refine(isValidObjectId, "Invalid id");
const date = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
    .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Invalid date");
const today = () => new Date().toISOString().slice(0, 10);
const invoiceSchema = z
    .object({
    _id: objectId.optional(),
    customer: objectId,
    invoiceDate: date,
    buyerOrderNo: z.string().trim().min(1).max(50),
    buyerOrderDate: date,
    eWayBillNo: z.string().trim().max(30).default(""),
    transporter: z.string().trim().min(1).max(100),
    destination: z.string().trim().min(1).max(100),
    lrNo: z.string().trim().max(30).default(""),
    productInfo: z
        .array(z.object({
        product: objectId,
        quantity: z.coerce.number().min(0.001).max(1_000_000),
        rate: z.coerce.number().min(0.01).max(10_000_000),
        unit: z.string().trim().min(1).max(30),
        gst: z.coerce.number().min(0).max(100).transform(String), // model stores it as a string
    }))
        .min(1)
        .max(100),
    notes: z.array(z.string().max(500)).max(30).default([]),
    courierCharges: z.coerce.number().min(0).max(100_000_000).default(0),
})
    .refine((d) => d.buyerOrderDate <= d.invoiceDate, "Order date cannot be after invoice date.")
    .refine((d) => d.invoiceDate <= today(), "Invoice date cannot be in the future.");
const formatInvoiceNumber = (s = {}) => [s.prefix, s.financialYear, String(s.invoiceNumber ?? 1).padStart(s.padding ?? 3, "0")]
    .filter(Boolean)
    .join("/");
function calculate(items, courierCharges, sameState) {
    const base = items.map((i) => toPaise(new Decimal(i.quantity).times(i.rate)));
    const gross = Decimal.sum(...base);
    const courier = toPaise(courierCharges);
    let tax = ZERO;
    let courierUsed = ZERO;
    items.forEach((item, i) => {
        const share = i === items.length - 1
            ? courier.minus(courierUsed) // last item takes the leftover paise
            : gross.isZero()
                ? ZERO
                : courier.times(base[i]).div(gross).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
        courierUsed = courierUsed.plus(share);
        tax = tax.plus(base[i].plus(share).times(item.gst).div(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP));
    });
    const taxable = gross.plus(courier);
    const subtotal = taxable.plus(tax);
    const total = subtotal.div(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).times(100); // nearest rupee
    const cgst = tax.div(2).toDecimalPlaces(0, Decimal.ROUND_DOWN);
    return {
        taxMode: sameState ? "CGST_SGST" : "IGST",
        courierCharges: toRupees(courier),
        taxableAmount: toRupees(taxable),
        igstAmount: toRupees(sameState ? ZERO : tax),
        cgstAmount: toRupees(sameState ? cgst : ZERO),
        sgstAmount: toRupees(sameState ? tax.minus(cgst) : ZERO),
        roundedOff: toRupees(total.minus(subtotal)),
        totalAmount: toRupees(total),
    };
}
function requestHash(input) {
    return createHash("sha256").update(JSON.stringify(input)).digest("hex");
}
async function loadInvoiceReferences(input) {
    const ids = [...new Set(input.productInfo.map((i) => i.product))];
    const [customer, productCount] = await Promise.all([
        CustomerModel.findById(input.customer).lean(),
        ProductModel.countDocuments({ _id: { $in: ids } }),
    ]);
    if (!customer)
        throw new HttpError(404, "Customer not found.");
    if (productCount !== ids.length) {
        throw new HttpError(404, "One or more products were not found.");
    }
    if (!GSTIN.test(customer.gstin ?? "")) {
        throw new HttpError(400, "Customer GSTIN is missing or invalid.");
    }
    return customer;
}
async function updateInvoice(id, input) {
    const existing = await InvoiceModel.findById(id).select("status").lean();
    if (!existing)
        throw new HttpError(404, "Invoice not found.");
    if (existing.status === "CANCELLED") {
        throw new HttpError(409, "A cancelled invoice cannot be edited.");
    }
    const [customer, company] = await Promise.all([
        loadInvoiceReferences(input),
        CompanyModel.findOne({ singletonKey: "primary" }).lean(),
    ]);
    if (!company)
        throw new HttpError(404, "Company not found.");
    const sellerGstin = company.gstin ?? "";
    if (!GSTIN.test(sellerGstin)) {
        throw new HttpError(400, "Company GSTIN is missing or invalid.");
    }
    const updated = await InvoiceModel.findOneAndUpdate({ _id: id, status: { $ne: "CANCELLED" } }, {
        $set: {
            ...input,
            ...calculate(input.productInfo, input.courierCharges, customer.gstin.slice(0, 2) === sellerGstin.slice(0, 2)),
        },
        $inc: { pdfVersion: 1 },
    }, { new: true, runValidators: true }).lean();
    if (updated)
        return updated;
    const current = await InvoiceModel.findById(id).select("status").lean();
    if (!current)
        throw new HttpError(404, "Invoice not found.");
    throw new HttpError(409, "A cancelled invoice cannot be edited.");
}
export async function createOrUpdateInvoice(body, key) {
    let parsed;
    try {
        parsed = invoiceSchema.parse(body);
    }
    catch (error) {
        if (error instanceof z.ZodError) {
            throw new HttpError(400, error.issues[0]?.message ?? "Invalid invoice details.");
        }
        throw error;
    }
    const { _id, ...input } = parsed;
    if (_id)
        return updateInvoice(_id, input);
    const parsedKey = z.string().trim().min(1).max(200).safeParse(key);
    if (!parsedKey.success) {
        throw new HttpError(400, "A valid Idempotency-Key header is required.");
    }
    const idempotencyKey = parsedKey.data;
    const hash = requestHash(input);
    const existing = await InvoiceModel.findOne({ idempotencyKey }).lean();
    if (existing) {
        if (existing.requestHash && existing.requestHash !== hash) {
            throw new HttpError(409, "Idempotency key was already used with different invoice details.");
        }
        return existing;
    }
    const customer = await loadInvoiceReferences(input);
    const session = await mongoose.startSession();
    try {
        let invoice;
        await session.withTransaction(async () => {
            // returns the company BEFORE the +1, so its number is this invoice's number
            const company = await CompanyModel.findOneAndUpdate({ singletonKey: "primary" }, { $inc: { "invoiceSettings.invoiceNumber": 1 } }, { session }).lean();
            if (!company)
                throw new HttpError(404, "Company not found.");
            const sellerGstin = company.gstin ?? "";
            if (!GSTIN.test(sellerGstin)) {
                throw new HttpError(400, "Company GSTIN is missing or invalid.");
            }
            const sellerStateCode = sellerGstin.slice(0, 2);
            const sameState = customer.gstin.slice(0, 2) === sellerStateCode;
            [invoice] = await InvoiceModel.create([
                {
                    ...input,
                    ...calculate(input.productInfo, input.courierCharges, sameState),
                    invoiceNumber: formatInvoiceNumber(company.invoiceSettings),
                    idempotencyKey,
                    requestHash: hash,
                },
            ], { session });
        });
        return invoice;
    }
    catch (error) {
        if (error instanceof mongoose.mongo.MongoServerError &&
            error.code === 11000 &&
            error.keyPattern?.idempotencyKey) {
            const duplicate = await InvoiceModel.findOne({ idempotencyKey }).lean();
            if (duplicate) {
                if (duplicate.requestHash && duplicate.requestHash !== hash) {
                    throw new HttpError(409, "Idempotency key was already used with different invoice details.");
                }
                return duplicate;
            }
        }
        throw error;
    }
    finally {
        await session.endSession();
    }
}
