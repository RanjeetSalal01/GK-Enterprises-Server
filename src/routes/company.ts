import { Router } from "express";
import {
  getCompanyInfo,
  saveCompanyInfo,
} from "../controllers/companyController";

const router = Router();

router.get("/getCompanyInfo", getCompanyInfo);
router.put("/saveCompanyInfo", saveCompanyInfo);

export default router;
