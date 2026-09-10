import { httpRouter } from "convex/server";
import { authComponent, createAuth } from "./auth";
import { allowedOrigins } from "./config";

const http = httpRouter();

if (!process.env.ALLOWED_ORIGINS) {
  console.warn(
    "ALLOWED_ORIGINS is not set — using localhost defaults. Set this in production.",
  );
}

authComponent.registerRoutes(http, createAuth, {
  cors: {
    allowedOrigins,
  },
});

export default http;
