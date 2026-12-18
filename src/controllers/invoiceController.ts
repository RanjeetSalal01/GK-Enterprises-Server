import type { Request, Response } from "express";
import { isValidObjectId } from "mongoose";

import { InvoiceModel } from "../models/index.ts";
import { createOrUpdateInvoice } from "../services/invoiceService.ts";
import { HttpError } from "../utils/HttpError.ts";
import { listQuery } from "../utils/listQuery.ts";

export const createAndUpdateInvoice = async (req: Request, res: Response) => {
  const isUpdate = typeof req.body?._id === "string" && req.body._id.length > 0;
  const invoice = await createOrUpdateInvoice(
    req.body,
    req.get("Idempotency-Key") ?? "",
  );

  return res.status(isUpdate ? 200 : 201).json({
    message: isUpdate ? "Invoice updated successfully." : "Invoice created successfully.",
    invoice,
  });
};

export const getInvoices = async (req: Request, res: Response) => {
  const { filter, skip, limit } = listQuery(req, [
    "invoiceNumber",
    "buyerOrderNo",
    "destination",
  ]);
  const [data, total] = await Promise.all([
    InvoiceModel.find(filter)
      .populate("customer")
      .populate("productInfo.product")
      .sort({ invoiceDate: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    InvoiceModel.countDocuments(filter),
  ]);
  const page = Math.floor(skip / limit) + 1;

  return res.json({
    success: true,
    data,
    pagination: {
      page,
      pageSize: limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
};

export const getInvoiceById = async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new HttpError(400, "Invalid invoice id.");

  const invoice = await InvoiceModel.findById(id)
    .populate("customer")
    .populate("productInfo.product")
    .lean();
  if (!invoice) throw new HttpError(404, "Invoice not found.");

  return res.json({ success: true, data: invoice });
};

export const deleteInvoice = async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) throw new HttpError(400, "Invalid invoice id.");

  const invoice = await InvoiceModel.findOneAndUpdate(
    { _id: id, status: { $ne: "CANCELLED" } },
    { $set: { status: "CANCELLED", cancelledAt: new Date() } },
    { new: true, runValidators: true },
  )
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
  if (!existing) throw new HttpError(404, "Invoice not found.");

  return res.json({
    success: true,
    message: "Invoice is already cancelled.",
    data: existing,
  });
};
