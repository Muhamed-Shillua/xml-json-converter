import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { config } from "./config/index.js";
import converterRouter from "./routes/converter.js";
import { errorHandler } from "./middlewares/error.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.set("env", config.env);
app.use(express.static(path.join(__dirname, "public")));
app.use("/api/v1", converterRouter);
app.get("/health", (req, res) => {
  res
    .status(200)
    .json({ status: "healthy", timestamp: new Date().toISOString() });
});

app.use(errorHandler);

export default app;
