import { Router } from "express";
import { getCustomers, createOrUpdateCustomer, getCustomerById, } from "../controllers/customerController.js";
const router = Router();
router.get("/getCustomers", getCustomers);
router.get("/getCustomerById/:id", getCustomerById);
router.post("/createOrUpdateCustomer", createOrUpdateCustomer);
export default router;
