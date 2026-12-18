import { Request, Response, NextFunction } from "express";
import { ProductModel } from "../models/index.ts";
import { listQuery } from "../utils/listQuery.ts";

export async function getProducts(req: Request, res: Response) {
  const { filter, skip, limit } = listQuery(req, ["name", "hsn", "partNumber"]);
  const data = await ProductModel.find(filter)
    .sort({ _id: 1 })
    .skip(skip)
    .limit(limit)
    .lean();
  res.json({ success: true, data });
}

export async function getProductById(req: Request, res: Response) {
  const { id } = req.params;
  const products = await ProductModel.findById(id);
  res.json({ success: true, data: products });
}

export async function createOrUpdateProduct(req: Request, res: Response) {
  const { id, ...data } = req.body;
  let product;
  if (!id) {
    console.log(id);
    product = await ProductModel.create(data);
  } else {
    product = await ProductModel.findOneAndUpdate(
      { _id: id },
      { $set: data },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    ).lean();
  }

  res.json({ success: true, data: product });
}
