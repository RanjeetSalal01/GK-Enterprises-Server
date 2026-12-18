import { Router } from "express";
import {
  getProducts,
  createOrUpdateProduct,
  getProductById,
} from "../controllers/productController.ts";

const router = Router();

router.get("/getProducts", getProducts);
router.get('/getProductById/:id', getProductById)
router.post("/createOrUpdateProduct", createOrUpdateProduct);

export default router;
