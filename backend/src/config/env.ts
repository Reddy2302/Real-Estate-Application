import "dotenv/config";
import path from "node:path";

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProduction: process.env.NODE_ENV === "production",
  isTest: process.env.NODE_ENV === "test",
  port: Number(process.env.PORT) || 4000,
  databaseUrl: process.env.DATABASE_URL ?? "",
  accessSecret: process.env.JWT_ACCESS_SECRET ?? "development-access-secret-change-me",
  refreshSecret: process.env.JWT_REFRESH_SECRET ?? "development-refresh-secret-change-me",
  frontendOrigins: (process.env.FRONTEND_URL ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean),
  primaryFrontendOrigin:
    (process.env.FRONTEND_URL ?? "http://localhost:3000").split(",")[0]?.trim().replace(/\/$/, "") ||
    "http://localhost:3000",
  publicApiUrl: (process.env.PUBLIC_API_URL ?? `http://localhost:${Number(process.env.PORT) || 4000}`).replace(/\/$/, ""),
  emailProvider: process.env.EMAIL_PROVIDER ?? (process.env.NODE_ENV === "production" ? "resend" : "console"),
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  emailFrom: process.env.EMAIL_FROM ?? "",
  uploadsDir: process.env.UPLOADS_DIR ? path.resolve(process.env.UPLOADS_DIR) : path.resolve(process.cwd(), "uploads"),
  refreshCookie: "estatehub_refresh",
  refreshLifetimeMs: 7 * 24 * 60 * 60 * 1000,
};

export function validateProductionEnv(): void {
  if (
    env.isProduction &&
    (!env.databaseUrl ||
      !process.env.JWT_ACCESS_SECRET ||
      process.env.JWT_ACCESS_SECRET.length < 32 ||
      !process.env.JWT_REFRESH_SECRET ||
      process.env.JWT_REFRESH_SECRET.length < 32 ||
      !process.env.FRONTEND_URL)
  ) {
    throw new Error("Production requires DATABASE_URL, FRONTEND_URL, and JWT secrets of at least 32 characters.");
  }
}
