import dotenv from "dotenv";

dotenv.config();

const port = parseInt(process.env.PORT, 10) || 3000;
const env = process.env.NODE_ENV || "development";

export const config = {
  port,
  env,
  isProduction: env === "production",
};
