import { createHash } from 'node:crypto';
import Decimal from 'decimal.js';
import mongoose from 'mongoose';
import {
  BankAccountModel,
  CompanyModel,
  CustomerModel,
  InvoiceCounterModel,
  InvoiceModel,
  ProductModel,
} from '../models';
import { InvoiceLine } from '../models/Invoice';
import { amountToWords } from '../utils/amountToWords';
import { HttpError } from '../utils/HttpError';
import { requestObject } from '../utils/requestValidation';
import {
  calculateInvoiceTotals,
  calculateLineAmounts,
  TaxMode,
  taxModeForState,
} from './invoiceCalculator';

const toDecimal128 = (value: Decimal): mongoose.Types.Decimal128 => {
  if (!value.isFinite() || value.precision(true) > 34 || value.e > 6144 || value.e < -6176) {
    throw new HttpError(400, 'A calculated value is outside the supported Decimal128 range.');
  }
  return mongoose.Types.Decimal128.fromString(value.toFixed());
};

export interface InvoiceDraft {
  customerId: string;
  bankAccountId?: string;
  invoiceDate?: Date;
  placeOfSupplyStateCode?: string;
  items: Array<{ productId: string; quantity: string }>;
  buyerOrderNo?: string;
  buyerOrderDate?: Date;
  eWayBillNo?: string;
  transporter?: string;
  buyerName?: string;
  destination?: string;
  lrNo?: string;
  subject?: string;
  notes: string[];
}

interface CalculatedLine {
  product: mongoose.Types.ObjectId;
  description: string;
  hsnSac?: string;
  partNumber?: string;
  unit?: string;
  quantity: mongoose.Types.Decimal128;
  unitRate: mongoose.Types.Decimal128;
  taxableAmount: mongoose.Types.Decimal128;
  gstRate: mongoose.Types.Decimal128;
  igstAmount: mongoose.Types.Decimal128;
  cgstAmount: mongoose.Types.Decimal128;
  sgstAmount: mongoose.Types.Decimal128;
}

interface Calculation {
  customer: mongoose.Types.ObjectId;
  bankAccount?: mongoose.Types.ObjectId;
  invoiceDate: Date;
  placeOfSupplyStateCode: string;
  sellerSnapshot: {
    name: string;
    businessDescription?: string;
    address?: string;
    gstin?: string;
    pan?: string;
  };
  customerSnapshot: {
    name: string;
    address?: string;
    gstin?: string;
    pan?: string;
  };
  bankSnapshot?: {
    name?: string;
    bankName?: string;
    accountNumber?: string;
    branchName?: string;
    ifscCode?: string;
  };
  lines: CalculatedLine[];
  taxMode: 'IGST' | 'CGST_SGST';
  taxableAmount: mongoose.Types.Decimal128;
  igstAmount: mongoose.Types.Decimal128;
  cgstAmount: mongoose.Types.Decimal128;
  sgstAmount: mongoose.Types.Decimal128;
  totalAmount: mongoose.Types.Decimal128;
  roundedOff: mongoose.Types.Decimal128;
  amountInWords: string;
}

function readString(
  record: Record<string, unknown>,
  key: string,
  options: { required?: boolean; maxLength?: number } = {},
): string | undefined {
  const value = record[key];
  if (value === undefined || value === null || value === '') {
    if (options.required) {
      throw new HttpError(400, `${key} is required.`);
    }
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new HttpError(400, `${key} must be a string.`);
  }
  const normalized = value.trim();
  if (options.required && !normalized) {
    throw new HttpError(400, `${key} is required.`);
  }
  if (normalized.length > (options.maxLength ?? 500)) {
    throw new HttpError(400, `${key} is too long.`);
  }
  return normalized || undefined;
}

function readDate(record: Record<string, unknown>, key: string): Date | undefined {
  const value = readString(record, key, { maxLength: 40 });
  if (!value) {
    return undefined;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new HttpError(400, `${key} must be a valid ISO date.`);
  }
  return parsed;
}

export function parseInvoiceDraft(value: unknown): InvoiceDraft {
  const body = requestObject(value);
  const customerId = readString(body, 'customerId', { required: true })!;
  if (!mongoose.isValidObjectId(customerId)) {
    throw new HttpError(400, 'customerId must be a valid MongoDB ID.');
  }

  const bankAccountId = readString(body, 'bankAccountId');
  if (bankAccountId && !mongoose.isValidObjectId(bankAccountId)) {
    throw new HttpError(400, 'bankAccountId must be a valid MongoDB ID.');
  }

  const placeOfSupplyStateCode = readString(body, 'placeOfSupplyStateCode');
  if (placeOfSupplyStateCode && !/^\d{2}$/.test(placeOfSupplyStateCode)) {
    throw new HttpError(400, 'placeOfSupplyStateCode must be a two-digit GST state code.');
  }

  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 100) {
    throw new HttpError(400, 'items must contain between 1 and 100 products.');
  }
  const items = body.items.map((item, index) => {
    const line = requestObject(item);
    const productId = readString(line, 'productId', { required: true })!;
    if (!mongoose.isValidObjectId(productId)) {
      throw new HttpError(400, `items[${index}].productId must be a valid MongoDB ID.`);
    }
    const quantity = readString(line, 'quantity', { required: true, maxLength: 40 })!;
    if (!/^\d+(?:\.\d+)?$/.test(quantity) || !new Decimal(quantity).isFinite()) {
      throw new HttpError(400, `items[${index}].quantity must be a positive decimal string.`);
    }
    if (new Decimal(quantity).precision(true) > 34) {
      throw new HttpError(400, `items[${index}].quantity exceeds Decimal128 precision.`);
    }
    if (new Decimal(quantity).lte(0)) {
      throw new HttpError(400, `items[${index}].quantity must be greater than zero.`);
    }
    return { productId, quantity };
  });

  let notes: string[] = [];
  if (body.notes !== undefined) {
    if (
      !Array.isArray(body.notes) ||
      body.notes.length > 10 ||
      body.notes.some((note) => typeof note !== 'string' || note.trim().length > 500)
    ) {
      throw new HttpError(400, 'notes must be an array of up to 10 strings, each at most 500 characters.');
    }
    notes = body.notes.map((note) => (note as string).trim()).filter(Boolean);
  }

  return {
    customerId,
    bankAccountId,
    invoiceDate: readDate(body, 'invoiceDate'),
    placeOfSupplyStateCode,
    items,
    buyerOrderNo: readString(body, 'buyerOrderNo', { maxLength: 100 }),
    buyerOrderDate: readDate(body, 'buyerOrderDate'),
    eWayBillNo: readString(body, 'eWayBillNo', { maxLength: 100 }),
    transporter: readString(body, 'transporter', { maxLength: 150 }),
    buyerName: readString(body, 'buyerName', { maxLength: 150 }),
    destination: readString(body, 'destination', { maxLength: 150 }),
    lrNo: readString(body, 'lrNo', { maxLength: 100 }),
    subject: readString(body, 'subject', { maxLength: 250 }),
    notes,
  };
}

function canonicalize(value: unknown): unknown {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map(canonicalize);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, canonicalize(item)]),
    );
  }
  return value;
}

function hashRequest(draft: InvoiceDraft, revisedFrom?: string): string {
  return createHash('sha256')
    .update(JSON.stringify(canonicalize({ draft, revisedFrom })))
    .digest('hex');
}

function duplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 11000
  );
}

function getBusinessYear(date: Date): number {
  return Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Kolkata' }).format(date));
}

async function allocateInvoiceNumber(date: Date): Promise<string> {
  const year = getBusinessYear(date);
  let counter;
  try {
    counter = await InvoiceCounterModel.findOneAndUpdate(
      { year },
      { $inc: { sequence: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ).exec();
  } catch (error) {
    if (!duplicateKey(error)) {
      throw error;
    }
    counter = await InvoiceCounterModel.findOneAndUpdate(
      { year },
      { $inc: { sequence: 1 } },
      { new: true },
    ).exec();
  }
  if (!counter) {
    throw new Error(`Could not allocate an invoice number for ${year}.`);
  }
  return `INV-${year}-${String(counter.sequence).padStart(3, '0')}`;
}

async function calculate(draft: InvoiceDraft): Promise<Calculation> {
  const [company, customer, bankAccount] = await Promise.all([
    CompanyModel.findOne({ singletonKey: 'primary' }).exec(),
    CustomerModel.findById(draft.customerId).exec(),
    draft.bankAccountId ? BankAccountModel.findById(draft.bankAccountId).exec() : undefined,
  ]);
  if (!company) {
    throw new HttpError(409, 'Set up the company profile before creating invoices.');
  }
  if (!customer) {
    throw new HttpError(404, 'Customer not found.');
  }
  if (draft.bankAccountId && !bankAccount) {
    throw new HttpError(404, 'Bank account not found.');
  }
  if (company.gstin && company.gstin.slice(0, 2) !== company.stateCode) {
    throw new HttpError(409, 'Company GSTIN state code does not match the company profile.');
  }
  if (customer.gstin && !/^\d{2}[A-Z0-9]{13}$/.test(customer.gstin)) {
    throw new HttpError(409, 'Customer GSTIN is invalid; correct the customer profile.');
  }
  if (
    customer.gstin &&
    draft.placeOfSupplyStateCode &&
    draft.placeOfSupplyStateCode !== customer.gstin.slice(0, 2)
  ) {
    throw new HttpError(400, 'placeOfSupplyStateCode must match the customer GSTIN state prefix.');
  }

  const placeOfSupplyStateCode =
    draft.placeOfSupplyStateCode ?? customer.gstin?.slice(0, 2);
  if (!placeOfSupplyStateCode) {
    throw new HttpError(
      400,
      'placeOfSupplyStateCode is required when the customer has no GSTIN.',
    );
  }
  if (!/^\d{2}$/.test(placeOfSupplyStateCode)) {
    throw new HttpError(400, 'The place-of-supply state code is invalid.');
  }

  const productIds = [...new Set(draft.items.map((item) => item.productId))];
  const products = await ProductModel.find({ _id: { $in: productIds } }).exec();
  const productsById = new Map(products.map((product) => [product._id.toString(), product]));
  if (productsById.size !== productIds.length) {
    throw new HttpError(404, 'One or more products were not found.');
  }

  const taxMode: TaxMode = taxModeForState(company.stateCode ?? '', placeOfSupplyStateCode);
  const calculatedLines = draft.items.map((item) => {
    const product = productsById.get(item.productId);
    if (!product) {
      throw new HttpError(404, 'Product not found.');
    }
    const unitRate = new Decimal(product.unitRate.toString());
    const gstRate = new Decimal(product.gstRate.toString());
    if (!unitRate.isFinite() || unitRate.isNegative()) {
      throw new HttpError(409, `Product "${product.name}" has an invalid unit rate.`);
    }
    if (!gstRate.isFinite() || gstRate.isNegative() || gstRate.gt(100)) {
      throw new HttpError(409, `Product "${product.name}" has an invalid GST rate.`);
    }
    return {
      product,
      amounts: calculateLineAmounts(
        item.quantity,
        unitRate.toString(),
        gstRate.toString(),
        taxMode,
      ),
    };
  });

  const lines = calculatedLines.map(({ product, amounts }): CalculatedLine => {
    return {
      product: product._id,
      description: product.name,
      hsnSac: product.hsn,
      partNumber: product.partNumber,
      unit: product.unit,
      quantity: toDecimal128(amounts.quantity),
      unitRate: product.unitRate,
      taxableAmount: toDecimal128(amounts.taxableAmount),
      gstRate: product.gstRate,
      igstAmount: toDecimal128(amounts.igstAmount),
      cgstAmount: toDecimal128(amounts.cgstAmount),
      sgstAmount: toDecimal128(amounts.sgstAmount),
    };
  });

  const totals = calculateInvoiceTotals(calculatedLines.map(({ amounts }) => amounts));

  return {
    customer: customer._id,
    bankAccount: bankAccount?._id,
    invoiceDate: draft.invoiceDate ?? new Date(),
    placeOfSupplyStateCode,
    sellerSnapshot: {
      name: company.name || '',
      businessDescription: company.businessDescription,
      address: company.address,
      gstin: company.gstin,
      pan: company.pan,
    },
    customerSnapshot: {
      name: customer.name,
      address: customer.address,
      gstin: customer.gstin,
      pan: customer.pan,
    },
    bankSnapshot: bankAccount
      ? {
          name: bankAccount.name,
          bankName: bankAccount.bankName,
          accountNumber: bankAccount.accountNumber,
          branchName: bankAccount.branchName,
          ifscCode: bankAccount.ifscCode,
        }
      : undefined,
    lines,
    taxMode,
    taxableAmount: toDecimal128(totals.taxableAmount),
    igstAmount: toDecimal128(totals.igstAmount),
    cgstAmount: toDecimal128(totals.cgstAmount),
    sgstAmount: toDecimal128(totals.sgstAmount),
    totalAmount: toDecimal128(totals.totalAmount),
    roundedOff: toDecimal128(totals.roundedOff),
    amountInWords: amountToWords(totals.totalAmount.toFixed(0)).toUpperCase(),
  };
}

export async function previewInvoice(draft: InvoiceDraft) {
  return calculate(draft);
}

export async function createInvoice(
  draft: InvoiceDraft,
  idempotencyKey: string,
  revisedFrom?: mongoose.Types.ObjectId,
  revisionNumber = revisedFrom ? 2 : 1,
) {
  if (!/^[A-Za-z0-9._:-]{1,128}$/.test(idempotencyKey)) {
    throw new HttpError(400, 'A valid Idempotency-Key header (1-128 characters) is required.');
  }
  const requestHash = hashRequest(draft, revisedFrom?.toString());
  const existing = await InvoiceModel.findOne({ idempotencyKey }).exec();
  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw new HttpError(409, 'Idempotency-Key was already used with a different request.');
    }
    return { invoice: existing, created: false };
  }

  const calculation = await calculate(draft);
  const invoiceNumber = await allocateInvoiceNumber(calculation.invoiceDate);
  try {
    const invoice = await InvoiceModel.create({
      ...calculation,
      invoiceNumber,
      invoiceDate: calculation.invoiceDate,
      buyerOrderNo: draft.buyerOrderNo,
      buyerOrderDate: draft.buyerOrderDate,
      eWayBillNo: draft.eWayBillNo,
      transporter: draft.transporter,
      buyerName: draft.buyerName,
      destination: draft.destination,
      lrNo: draft.lrNo,
      subject: draft.subject,
      notes: draft.notes,
      placeOfSupplyStateCode: calculation.placeOfSupplyStateCode,
      status: 'issued',
      revisionNumber,
      revisedFrom,
      idempotencyKey,
      requestHash,
    });
    return { invoice, created: true };
  } catch (error) {
    if (!duplicateKey(error)) {
      throw error;
    }
    const racedInvoice = await InvoiceModel.findOne({ idempotencyKey }).exec();
    if (!racedInvoice) {
      throw error;
    }
    if (racedInvoice.requestHash !== requestHash) {
      throw new HttpError(409, 'Idempotency-Key was already used with a different request.');
    }
    return { invoice: racedInvoice, created: false };
  }
}

export async function getInvoice(invoiceId: mongoose.Types.ObjectId) {
  const invoice = await InvoiceModel.findById(invoiceId)
    .select('-idempotencyKey -requestHash')
    .exec();
  if (!invoice) {
    throw new HttpError(404, 'Invoice not found.');
  }
  return invoice;
}

export interface InvoiceListFilters {
  search?: string;
  status?: 'issued' | 'cancelled';
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
}

export async function listInvoices(filters: InvoiceListFilters) {
  const query: Record<string, unknown> = {};
  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.from || filters.to) {
    const dateRange: { $gte?: Date; $lte?: Date } = {};
    if (filters.from) dateRange.$gte = filters.from;
    if (filters.to) dateRange.$lte = filters.to;
    query.invoiceDate = dateRange;
  }
  if (filters.search) {
    const escapedSearch = filters.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const expression = new RegExp(escapedSearch, 'i');
    query.$or = [
      { invoiceNumber: expression },
      { 'customerSnapshot.name': expression },
    ];
  }

  const [invoices, total] = await Promise.all([
    InvoiceModel.find(query)
      .select('-idempotencyKey -requestHash')
      .sort({ invoiceDate: -1, createdAt: -1 })
      .skip((filters.page - 1) * filters.pageSize)
      .limit(filters.pageSize)
      .exec(),
    InvoiceModel.countDocuments(query).exec(),
  ]);
  return {
    items: invoices,
    page: filters.page,
    pageSize: filters.pageSize,
    total,
    totalPages: Math.ceil(total / filters.pageSize),
  };
}

export async function cancelInvoice(
  invoiceId: mongoose.Types.ObjectId,
  reason?: string,
) {
  const invoice = await InvoiceModel.findOneAndUpdate(
    { _id: invoiceId, status: 'issued' },
    {
      $set: {
        status: 'cancelled',
        cancelledAt: new Date(),
        ...(reason ? { cancellationReason: reason } : {}),
      },
    },
    { new: true, runValidators: true },
  ).exec();
  if (invoice) {
    return invoice;
  }

  const existing = await InvoiceModel.findById(invoiceId).exec();
  if (!existing) {
    throw new HttpError(404, 'Invoice not found.');
  }
  throw new HttpError(409, `Invoice is already ${existing.status}.`);
}

export async function findRevisionBase(invoiceId: mongoose.Types.ObjectId) {
  const invoice = await InvoiceModel.findById(invoiceId).exec();
  if (!invoice) {
    throw new HttpError(404, 'Invoice not found.');
  }
  if (invoice.status !== 'issued') {
    throw new HttpError(409, 'A cancelled invoice cannot be revised.');
  }
  return invoice;
}
