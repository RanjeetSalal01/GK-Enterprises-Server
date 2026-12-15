import { Request, Response } from 'express';
import { DocumentType } from '@typegoose/typegoose';
import { Invoice } from '../models/Invoice';
import { generateAndStoreInvoicePdf } from '../services/invoicePdfGenerator';
import {
  cancelInvoice,
  createInvoice,
  findRevisionBase,
  getInvoice,
  InvoiceListFilters,
  listInvoices,
  parseInvoiceDraft,
  previewInvoice,
} from '../services/invoiceService';
import {
  optionalDate,
  parseMongoId,
  positiveInteger,
  queryString,
  requestObject,
} from '../utils/requestValidation';
import { HttpError } from '../utils/HttpError';

function publicInvoice(invoice: DocumentType<Invoice>) {
  const value = invoice.toObject();
  delete value.idempotencyKey;
  delete value.requestHash;
  return value;
}

async function respondWithIssuedInvoice(
  response: Response,
  invoice: DocumentType<Invoice>,
  created: boolean,
): Promise<void> {
  const invoiceId = invoice._id;
  let pdf = invoice.pdf?.status === 'ready' ? invoice.pdf : undefined;
  if (!pdf) {
    try {
      pdf = await generateAndStoreInvoicePdf(invoiceId);
    } catch (error) {
      console.error(`Invoice ${invoiceId.toString()} was issued but its PDF generation failed:`, error);
      response.status(503).json({
        error: 'Invoice was issued, but PDF generation failed. Retry using the regenerate-pdf endpoint.',
        invoiceId: invoiceId.toString(),
      });
      return;
    }
  }

  const savedInvoice = await getInvoice(invoiceId);
  response.status(created ? 201 : 200).json({
    invoice: publicInvoice(savedInvoice),
    pdf,
    created,
  });
}

export async function previewInvoiceController(request: Request, response: Response): Promise<void> {
  const draft = parseInvoiceDraft(request.body);
  response.json(await previewInvoice(draft));
}

export async function createInvoiceController(request: Request, response: Response): Promise<void> {
  const draft = parseInvoiceDraft(request.body);
  const result = await createInvoice(draft, request.header('Idempotency-Key') ?? '');
  await respondWithIssuedInvoice(response, result.invoice, result.created);
}

export async function listInvoicesController(request: Request, response: Response): Promise<void> {
  const statusValue = queryString(request.query.status, 'status');
  if (statusValue && statusValue !== 'issued' && statusValue !== 'cancelled') {
    throw new HttpError(400, 'status must be issued or cancelled.');
  }
  const filters: InvoiceListFilters = {
    search: queryString(request.query.search, 'search'),
    status: statusValue === 'issued' || statusValue === 'cancelled' ? statusValue : undefined,
    from: optionalDate(request.query.from, 'from'),
    to: optionalDate(request.query.to, 'to'),
    page: positiveInteger(request.query.page, 'page', 1, 1_000_000),
    pageSize: positiveInteger(request.query.pageSize, 'pageSize', 20, 100),
  };
  if (filters.from && filters.to && filters.from > filters.to) {
    throw new HttpError(400, 'from must be earlier than or equal to to.');
  }
  response.json(await listInvoices(filters));
}

export async function getInvoiceController(request: Request, response: Response): Promise<void> {
  const invoice = await getInvoice(parseMongoId(request.params.invoiceId, 'invoiceId'));
  response.json({ invoice });
}

export async function reviseInvoiceController(request: Request, response: Response): Promise<void> {
  const base = await findRevisionBase(parseMongoId(request.params.invoiceId, 'invoiceId'));
  const draft = parseInvoiceDraft(request.body);
  const result = await createInvoice(
    draft,
    request.header('Idempotency-Key') ?? '',
    base._id,
    base.revisionNumber + 1,
  );
  await respondWithIssuedInvoice(response, result.invoice, result.created);
}

export async function cancelInvoiceController(request: Request, response: Response): Promise<void> {
  const body = request.body === undefined ? {} : requestObject(request.body);
  const reason = body.reason;
  if (reason !== undefined && (typeof reason !== 'string' || reason.trim().length > 500)) {
    throw new HttpError(400, 'reason must be a string of at most 500 characters.');
  }
  const invoice = await cancelInvoice(
    parseMongoId(request.params.invoiceId, 'invoiceId'),
    typeof reason === 'string' ? reason.trim() || undefined : undefined,
  );
  response.json({ invoice: publicInvoice(invoice) });
}
