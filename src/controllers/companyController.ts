import { Request, Response } from "express";
import { CompanyModel } from "../models/index.ts";

export async function getCompanyInfo(_req: Request, res: Response) {
  const company = await CompanyModel.findOne({
    singletonKey: "primary",
  }).lean();
  res.json({ success: true, data: company });
}

export async function saveCompanyInfo(req: Request, res: Response) {
  const { singletonKey, _id, ...data } = req.body; // block these two fields

  const company = await CompanyModel.findOneAndUpdate(
    { singletonKey: "primary" },
    { $set: data },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  ).lean();

  res.json({ success: true, data: company });
}
