const baseOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim())
  : [
      "https://nook-web.localhost",
      "http://localhost:3002",
      "http://localhost:3000",
    ];

// Always include FRONTEND_URL in allowed origins so cross-domain auth works
// even if ALLOWED_ORIGINS doesn't explicitly list it.
const frontendUrl = process.env.FRONTEND_URL;
if (frontendUrl && !baseOrigins.includes(frontendUrl)) {
  baseOrigins.push(frontendUrl);
}

export const allowedOrigins = baseOrigins;
