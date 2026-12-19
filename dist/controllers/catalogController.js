"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listCustomersController = listCustomersController;
exports.listProductsController = listProductsController;
const models_1 = require("../models");
const requestValidation_1 = require("../utils/requestValidation");
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
async function listCustomersController(request, response) {
    const search = (0, requestValidation_1.queryString)(request.query.search, 'search');
    const page = (0, requestValidation_1.positiveInteger)(request.query.page, 'page', 1, 1_000_000);
    const pageSize = (0, requestValidation_1.positiveInteger)(request.query.pageSize, 'pageSize', 20, 100);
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
        models_1.CustomerModel.find(filter)
            .sort({ name: 1 })
            .skip((page - 1) * pageSize)
            .limit(pageSize)
            .exec(),
        models_1.CustomerModel.countDocuments(filter).exec(),
    ]);
    response.json({ items, page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
}
async function listProductsController(request, response) {
    const search = (0, requestValidation_1.queryString)(request.query.search, 'search');
    const page = (0, requestValidation_1.positiveInteger)(request.query.page, 'page', 1, 1_000_000);
    const pageSize = (0, requestValidation_1.positiveInteger)(request.query.pageSize, 'pageSize', 20, 100);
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
        models_1.ProductModel.find(filter)
            .sort({ name: 1 })
            .skip((page - 1) * pageSize)
            .limit(pageSize)
            .exec(),
        models_1.ProductModel.countDocuments(filter).exec(),
    ]);
    response.json({ items, page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
}
