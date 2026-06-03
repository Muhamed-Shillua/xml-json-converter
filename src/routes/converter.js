import { Router } from "express";
import {
  convertJsonToXml,
  convertXmlToJson,
} from "../controllers/converter.js";
import { validateContentType } from "../middlewares/validator.js";

const router = Router();

router.post(
  "/convert/json-to-xml",
  validateContentType("application/json"),
  convertJsonToXml,
);
router.post(
  "/convert/xml-to-json",
  validateContentType("application/xml"),
  convertXmlToJson,
);

export default router;
