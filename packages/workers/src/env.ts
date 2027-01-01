import type { D1Database } from "@cloudflare/workers-types";

export interface Env {
  DB: D1Database;
  NEXUS_PUBLIC_KEY?: string;
  CF_VERSION_METADATA?: { id: string };
}
