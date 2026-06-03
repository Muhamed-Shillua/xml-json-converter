import {
  streamJsonToXml,
  streamXmlToJson,
} from "../services/conversionService.js";
import { AppError } from "../middlewares/error.js";

export const convertJsonToXml = async (req, res, next) => {
  try {
    const rootTag =
      typeof req.query.rootTag === "string" ? req.query.rootTag.trim() : null;
    await streamJsonToXml(req, res, { rootTag });
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};

export const convertXmlToJson = async (req, res, next) => {
  try {
    await streamXmlToJson(req, res);
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};
