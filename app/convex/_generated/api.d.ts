/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as boards from "../boards.js";
import type * as cleanupMigration from "../cleanupMigration.js";
import type * as config from "../config.js";
import type * as files from "../files.js";
import type * as http from "../http.js";
import type * as ingest from "../ingest.js";
import type * as mail_magicLink from "../mail/magicLink.js";
import type * as mail_send from "../mail/send.js";
import type * as mail_shell from "../mail/shell.js";
import type * as membershipHelpers from "../membershipHelpers.js";
import type * as migration from "../migration.js";
import type * as notes from "../notes.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  boards: typeof boards;
  cleanupMigration: typeof cleanupMigration;
  config: typeof config;
  files: typeof files;
  http: typeof http;
  ingest: typeof ingest;
  "mail/magicLink": typeof mail_magicLink;
  "mail/send": typeof mail_send;
  "mail/shell": typeof mail_shell;
  membershipHelpers: typeof membershipHelpers;
  migration: typeof migration;
  notes: typeof notes;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  betterAuth: import("@convex-dev/better-auth/_generated/component.js").ComponentApi<"betterAuth">;
};
