import { CompanyModel } from "../models/index.js";
export async function getCompanyInfo(_req, res) {
    const company = await CompanyModel.findOne({
        singletonKey: "primary",
    }).lean();
    res.json({ success: true, data: company });
}
export async function saveCompanyInfo(req, res) {
    const { singletonKey, _id, ...data } = req.body; // block these two fields
    const company = await CompanyModel.findOneAndUpdate({ singletonKey: "primary" }, { $set: data }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }).lean();
    res.json({ success: true, data: company });
}
