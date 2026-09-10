import { betterAuth } from "better-auth";
import { magicLink } from "better-auth/plugins";
import { createClient } from "@convex-dev/better-auth";
import { convex, crossDomain } from "@convex-dev/better-auth/plugins";
import { getAuthConfigProvider } from "@convex-dev/better-auth/auth-config";
import { components } from "./_generated/api";
import type { GenericCtx } from "@convex-dev/better-auth";
import type { DataModel } from "./_generated/dataModel";
import { allowedOrigins } from "./config";
import { renderMagicLink } from "./mail/magicLink";
import { sendEmail } from "./mail/send";

const authConfigProvider = getAuthConfigProvider();

export const authConfig = {
  providers: [authConfigProvider],
};

export const authComponent = createClient<DataModel>(components.betterAuth);

export const createAuth = (ctx: GenericCtx<DataModel>) => {
  const baseURL = process.env.CONVEX_SITE_URL;
  if (!baseURL) throw new Error("CONVEX_SITE_URL environment variable must be set");
  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const socialProviders =
    googleClientId && googleClientSecret
      ? {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        }
      : {};
  return betterAuth({
    baseURL,
    // Be explicit to avoid redirect URI confusion (default is `/api/auth`).
    basePath: "/api/auth",
    secret: process.env.BETTER_AUTH_SECRET,
    database: authComponent.adapter(ctx),
    trustedOrigins: allowedOrigins,
    socialProviders,
    plugins: [
      magicLink({
        expiresIn: 60 * 10,
        sendMagicLink: async ({ email, url }) => {
          const { subject, html, text } = renderMagicLink({ link: url });
          await sendEmail({ to: email, subject, html, text });
        },
      }),
      convex({
        authConfig,
      }),
      crossDomain({ siteUrl: process.env.FRONTEND_URL || allowedOrigins[0] }),
    ],
  });
};

// Export clientApi for use in queries/mutations
export const { getAuthUser } = authComponent.clientApi();
