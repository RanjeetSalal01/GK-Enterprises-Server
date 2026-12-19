import express from "express";
import companyRouter from "./routes/company.js";
import invoiceRouter from "./routes/invoices.js";
import customerRouter from "./routes/customer.js";
import productRouter from "./routes/product.js";
const app = express();
// /api/company
app.use("/company", companyRouter);
// /api/invoice
app.use("/invoice", invoiceRouter);
// /api/product
app.use("/product", productRouter);
// /api/customer
app.use("/customer", customerRouter);
export default app;
