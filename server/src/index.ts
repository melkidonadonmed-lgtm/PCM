import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { getFirebaseAdminServices } from "./services/firebaseAdmin.js";
import { createStructuredLogger } from "./services/logger.js";
import { FirestoreQuotaService } from "./services/quotaService.js";

const env = loadEnv();
const logger = createStructuredLogger();
const { authVerifier, appCheckVerifier, firestore } = getFirebaseAdminServices(
  env.firebaseProjectId,
);
const quotaService = new FirestoreQuotaService(firestore, env.founderUids);

const app = createApp({
  env,
  authVerifier,
  appCheckVerifier,
  quotaService,
  logger,
});

const server = serve(
  {
    fetch: app.fetch,
    port: env.port,
    hostname: "0.0.0.0",
  },
  (info) => {
    logger.info({
      event: "server_started",
      route: `0.0.0.0:${info.port}`,
    });
  },
);

function shutdown(signal: string) {
  logger.info({ event: "server_shutdown", reason: signal });
  const forceTimer = setTimeout(() => {
    process.exit(1);
  }, 10_000);
  forceTimer.unref();
  server.close(() => {
    clearTimeout(forceTimer);
    process.exit(0);
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
