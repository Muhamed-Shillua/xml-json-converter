import { pipeline } from "stream/promises";
import { JsonToXmlTransform } from "../utils/jsonParser.js";
import { XmlToJsonTransform } from "../utils/xmlParser.js";

export const streamJsonToXml = async (req, res, options = {}) => {
  res.type("application/xml");
  await pipeline(
    req,
    new JsonToXmlTransform({ rootTag: options.rootTag }),
    res,
  );
};

export const streamXmlToJson = async (req, res) => {
  res.type("application/json");
  await pipeline(req, new XmlToJsonTransform(), res);
};
