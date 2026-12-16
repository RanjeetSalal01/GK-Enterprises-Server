import { Router } from "express";
import {
  getCompanyInfo,
  saveCompanyInfo,
} from "../controllers/companyController.ts";

const router = Router();

router.get("/getCompanyInfo", getCompanyInfo);
router.put("/saveCompanyInfo", saveCompanyInfo);

export default router;
