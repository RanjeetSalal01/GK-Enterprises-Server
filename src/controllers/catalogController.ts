import { Request, Response } from 'express';
import { CustomerModel, ProductModel } from '../models';
import { positiveInteger, queryString } from '../utils/requestValidation';

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function listCustomersController(request: Request, response: Response): Promise<void> {
  const search = queryString(request.query.search, 'search');
  const page = positiveInteger(request.query.page, 'page', 1, 1_000_000);
  const pageSize = positiveInteger(request.query.pageSize, 'pageSize', 20, 100);
  const filter = search
    ? {
        $or: [
          { name: new RegExp(escapeRegex(search), 'i') },
          { email: new RegExp(escapeRegex(search), 'i') },
          { gstin: new RegExp(escapeRegex(search), 'i') },
        ],
      }
    : {};

  const [items, total] = await Promise.all([
    CustomerModel.find(filter)
      .sort({ name: 1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .exec(),
    CustomerModel.countDocuments(filter).exec(),
  ]);
  response.json({ items, page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
}

export async function listProductsController(request: Request, response: Response): Promise<void> {
  const search = queryString(request.query.search, 'search');
  const page = positiveInteger(request.query.page, 'page', 1, 1_000_000);
  const pageSize = positiveInteger(request.query.pageSize, 'pageSize', 20, 100);
  const expression = search ? new RegExp(escapeRegex(search), 'i') : undefined;
  const filter = expression
    ? {
        $or: [
          { name: expression },
          { hsn: expression },
          { partNumber: expression },
        ],
      }
    : {};

  const [items, total] = await Promise.all([
    ProductModel.find(filter)
      .sort({ name: 1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .exec(),
    ProductModel.countDocuments(filter).exec(),
  ]);
  response.json({ items, page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
}
