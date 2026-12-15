import { createHash, Hash } from 'node:crypto';
import { Transform, TransformCallback, Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import mongoose from 'mongoose';
import { Response } from 'express';
import { InvoiceModel } from '../models';
import { HttpError } from '../utils/HttpError';

const bucketName = 'invoicePdfs';
const maxPdfSize = 20 * 1024 * 1024;
const pdfSignature = Buffer.from('%PDF-');

class PdfInputValidator extends Transform {
  public readonly hash: Hash = createHash('sha256');
  public size = 0;
  private initialBytes = Buffer.alloc(0);
  private hasValidatedSignature = false;

  override _transform(
    chunk: Buffer,
    _encoding: BufferEncoding,
    callback: TransformCallback,
  ): void {
    this.size += chunk.length;
    if (this.size > maxPdfSize) {
      callback(new HttpError(413, 'PDF exceeds the 20 MB upload limit.'));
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
        callback(new HttpError(400, 'The uploaded file is not a valid PDF.'));
        return;
      }

      this.hasValidatedSignature = true;
      callback(null, combined);
      return;
    }

    callback(null, chunk);
  }

  override _flush(callback: TransformCallback): void {
    if (!this.hasValidatedSignature) {
      callback(new HttpError(400, 'The uploaded file is empty or not a valid PDF.'));
      return;
    }

    callback();
  }
}

function getBucket(): mongoose.mongo.GridFSBucket {
  const database = mongoose.connection.db;
  if (!database) {
    throw new HttpError(503, 'MongoDB is not connected.');
  }

  return new mongoose.mongo.GridFSBucket(database, { bucketName });
}

function buildPdfFileName(invoiceNumber: string): string {
  const safeInvoiceNumber = invoiceNumber.replace(/[^A-Za-z0-9._-]/g, '_');
  return `invoice-${safeInvoiceNumber}.pdf`;
}

async function deleteFileIfPresent(
  bucket: mongoose.mongo.GridFSBucket,
  fileId: mongoose.Types.ObjectId,
): Promise<void> {
  const fileExists = await bucket.find({ _id: fileId }).limit(1).hasNext();
  if (fileExists) {
    await bucket.delete(fileId);
  }
}

export interface StoredInvoicePdf {
  fileId: mongoose.Types.ObjectId;
  fileName: string;
  contentType: 'application/pdf';
  generatedAt: Date;
  templateVersion?: string;
  checksum: string;
  status: 'ready';
}

export async function storeInvoicePdf(
  invoiceId: mongoose.Types.ObjectId,
  source: Readable,
  templateVersion?: string,
): Promise<StoredInvoicePdf> {
  const invoice = await InvoiceModel.findById(invoiceId).select('invoiceNumber pdf __v').exec();
  if (!invoice) {
    throw new HttpError(404, 'Invoice not found.');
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
    await pipeline(source, validator, uploadStream);
  } catch (error) {
    try {
      await uploadStream.abort();
    } catch (cleanupError) {
      console.error('Failed to clean up an incomplete GridFS upload:', cleanupError);
    }
    throw error;
  }

  const fileId = uploadStream.id;
  if (!fileId) {
    throw new Error('GridFS completed the upload without returning a file ID.');
  }

  const generatedAt = new Date();
  const pdf: StoredInvoicePdf = {
    fileId,
    fileName,
    contentType: 'application/pdf',
    generatedAt,
    templateVersion,
    checksum: validator.hash.digest('hex'),
    status: 'ready',
  };

  try {
    const updateResult = await InvoiceModel.updateOne(
      { _id: invoice._id, __v: invoice.__v },
      { $set: { pdf }, $inc: { __v: 1 } },
      { runValidators: true },
    ).exec();

    if (updateResult.matchedCount !== 1) {
      throw new HttpError(409, 'Invoice changed while the PDF was being uploaded. Try again.');
    }
  } catch (error) {
    try {
      await deleteFileIfPresent(bucket, fileId);
    } catch (cleanupError) {
      console.error('Failed to remove an unreferenced GridFS PDF:', cleanupError);
    }
    throw error;
  }

  const previousFileId = invoice.pdf?.fileId;
  if (previousFileId && !previousFileId.equals(fileId)) {
    try {
      await deleteFileIfPresent(bucket, previousFileId);
    } catch (error) {
      console.error('Failed to remove the replaced GridFS PDF:', error);
    }
  }

  return pdf;
}

export async function streamInvoicePdf(
  invoiceId: mongoose.Types.ObjectId,
  response: Response,
): Promise<void> {
  const invoice = await InvoiceModel.findById(invoiceId).select('invoiceNumber pdf').exec();
  if (!invoice) {
    throw new HttpError(404, 'Invoice not found.');
  }

  const pdf = invoice.pdf;
  if (!pdf?.fileId || pdf.status !== 'ready') {
    throw new HttpError(404, 'PDF is not available for this invoice.');
  }

  const bucket = getBucket();
  const file = await bucket.find({ _id: pdf.fileId }).limit(1).next();
  if (!file || file.metadata?.invoiceId?.toString() !== invoice._id.toString()) {
    await InvoiceModel.updateOne(
      { _id: invoice._id, 'pdf.fileId': pdf.fileId },
      { $set: { 'pdf.status': 'missing' } },
    ).exec();
    throw new HttpError(404, 'The stored PDF is missing.');
  }

  const fileName = buildPdfFileName(invoice.invoiceNumber);
  response.type('application/pdf');
  response.attachment(fileName);
  response.setHeader('Content-Length', file.length.toString());
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');

  await pipeline(bucket.openDownloadStream(pdf.fileId), response);
}
