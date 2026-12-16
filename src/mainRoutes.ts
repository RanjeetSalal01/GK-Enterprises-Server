import express from "express";
import companyRouter from "./routes/company.ts";

const app = express();

// /api/company
app.use("/company", companyRouter);

export default app;
