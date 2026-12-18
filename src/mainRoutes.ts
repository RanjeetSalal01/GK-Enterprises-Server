import express from "express";
import companyRouter from "./routes/company.ts";
import invoiceRouter from "./routes/invoices.ts";
import customerRouter from "./routes/customer.ts";
import productRouter from "./routes/product.ts";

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
