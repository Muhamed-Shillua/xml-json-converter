import app from "./src/app.js";
import { config } from "./src/config/index.js";

const server = app.listen(config.port, () => {
  console.log(`Server listening on port ${config.port} in ${config.env} mode`);
});

const shutdown = (source, error) => {
  console.error(source, error?.message || error);
  server.close(() => process.exit(1));
};

process.on("unhandledRejection", (err) => shutdown("UNHANDLED REJECTION", err));
process.on("uncaughtException", (err) => shutdown("UNCAUGHT EXCEPTION", err));
