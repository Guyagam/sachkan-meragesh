// Copies packages/engine/src into supabase/functions/_shared/engine so the
// Edge Function deploys with the exact same engine the tests cover.
// Run before every deploy: node scripts/sync-engine.js
import { cpSync, rmSync, mkdirSync } from "node:fs";
const src = new URL("../packages/engine/src/", import.meta.url);
const dst = new URL("../supabase/functions/_shared/engine/", import.meta.url);
rmSync(dst, { recursive: true, force: true });
mkdirSync(dst, { recursive: true });
cpSync(src, dst, { recursive: true });
console.log("engine synced to supabase/functions/_shared/engine");
