import { Request, Response } from 'express';
import { generateAndStoreInvoicePdf } from '../services/invoicePdfGenerator';
import { storeInvoicePdf, streamInvoicePdf } from '../services/invoicePdfStorage';
import { HttpError } from '../utils/HttpError';
import { parseMongoId } from '../utils/requestValidation';

function parseTemplateVersion(request: Request): string | undefined {
  const templateVersion = request.header('x-pdf-template-version')?.trim();
  if (templateVersion && !/^[A-Za-z0-9._-]{1,64}$/.test(templateVersion)) {
    throw new HttpError(400, 'X-PDF-Template-Version must be at most 64 safe characters.');
  }
  return templateVersion;
}

export async function uploadInvoicePdfController(
  request: Request,
  response: Response,
): Promise<void> {
  const invoiceId = parseMongoId(request.params.invoiceId, 'invoiceId');
  if (!request.is('application/pdf')) {
    throw new HttpError(415, 'Content-Type must be application/pdf.');
  }

  const contentLength = request.header('content-length');
  if (contentLength !== undefined) {
    if (!/^\d+$/.test(contentLength)) {
      throw new HttpError(400, 'Content-Length is invalid.');
    }
    if (Number(contentLength) > 20 * 1024 * 1024) {
      throw new HttpError(413, 'PDF exceeds the 20 MB upload limit.');
    }
  }

  const pdf = await storeInvoicePdf(invoiceId, request, parseTemplateVersion(request));
  response.status(200).json({ pdf });
}

export async function downloadInvoicePdfController(
  request: Request,
  response: Response,
): Promise<void> {
  const invoiceId = parseMongoId(request.params.invoiceId, 'invoiceId');
  await streamInvoicePdf(invoiceId, response);
}

export async function generateInvoicePdfController(
  request: Request,
  response: Response,
): Promise<void> {
  const invoiceId = parseMongoId(request.params.invoiceId, 'invoiceId');
  const pdf = await generateAndStoreInvoicePdf(invoiceId);
  response.status(201).json({ pdf });
}
