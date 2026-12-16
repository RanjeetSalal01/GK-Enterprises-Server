import express from "express";
import cors from "cors";
import mainRoutes from "./mainRoutes.ts";
import { errorHandler } from "./utils/errorHandler.ts";

const app = express();

app.use(cors());

app.use(express.json({ limit: "1mb" }));

app.get("/status", (_request, response) => {
  response.json({ status: "ok" });
});

app.use("/api", mainRoutes);

app.use(errorHandler);

export default app;
