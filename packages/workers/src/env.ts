import type { D1Database } from "@cloudflare/workers-types";

export interface Env {
  DB: D1Database;
  NEXUS_PUBLIC_KEY?: string;
  NEXUS_URL: string;
  HIYOCORD_MANIFEST_ID: string;
  HIYOCORD_PRIVATE_KEY: string;
  HIYOCORD_KEY_ALGORITHM: string;
  CF_VERSION_METADATA?: { id: string };
}
