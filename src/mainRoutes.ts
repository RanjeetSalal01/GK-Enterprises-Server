import express from "express";
import companyRouter from "./routes/company";
import customersRouter from "./routes/customers";
import invoicesRouter from "./routes/invoices";
import invoicePdfsRouter from "./routes/invoicePdfs";
import productsRouter from "./routes/products";

const app = express();

// /api/company
app.use("/company", companyRouter);

// /api/customers
app.use("/customers", customersRouter);

// /api/products
app.use("/products", productsRouter);

// /api/invoices
app.use("/invoices", invoicesRouter);

// /api/invoices
app.use("/invoices", invoicePdfsRouter);

export default app;
