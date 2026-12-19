import { CustomerModel } from "../models/index.js";
import { listQuery } from "../utils/listQuery.js";
export async function getCustomers(req, res) {
    const { filter, skip, limit } = listQuery(req, [
        "name",
        "phone",
        "email",
        "state",
    ]);
    const data = await CustomerModel.find(filter)
        .sort({ _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean();
    res.json({ success: true, data });
}
export async function getCustomerById(req, res) {
    const { id } = req.params;
    const customer = await CustomerModel.findById(id);
    res.json({ success: true, data: customer });
}
export async function createOrUpdateCustomer(req, res) {
    const { _id, ...data } = req.body;
    let customer;
    if (!_id) {
        customer = await CustomerModel.create(data);
    }
    else {
        customer = await CustomerModel.findOneAndUpdate({ _id }, { $set: data }, {
            new: true,
            upsert: true,
            runValidators: true,
            setDefaultsOnInsert: true,
        }).lean();
    }
    res.json({ success: true, data: customer });
}
