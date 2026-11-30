// Usage: npx tsx scripts/seed-editable-events.ts <active-admin-email>
// Backfill the three website-only events as English drafts with their public slugs.
import { loadEnvConfig } from "@next/env";
import { and, eq } from "drizzle-orm";
import events from "./editable-events.json";

async function main() {
  const email = process.argv[2];
  if (!email) throw new Error("Pass the email of the CMS administrator running the import.");
  loadEnvConfig(process.cwd());
  const { db } = await import("../db");
  const { contentEntries, profiles } = await import("../db/schema");
  const { createEntry } = await import("../lib/content/entries");
  const [actor] = await db.select({ id: profiles.id }).from(profiles).where(and(
    eq(profiles.email, email), eq(profiles.role, "admin"), eq(profiles.status, "active"),
  ));
  if (!actor) throw new Error("Active CMS administrator not found.");

  for (const { slug, ...data } of events) {
    const [existing] = await db.select({ id: contentEntries.id }).from(contentEntries).where(and(
      eq(contentEntries.type, "event"), eq(contentEntries.locale, "en"), eq(contentEntries.slug, slug),
    ));
    if (existing) continue;
    const result = await createEntry("event", { data, slug, locale: "en", actorId: actor.id });
    if (!result.ok) throw new Error(`Invalid event ${slug}: ${JSON.stringify(result.errors)}`);
    console.log(`Created draft: ${slug}`);
  }
}

main().then(() => process.exit(0)).catch(() => {
  console.error("Event import failed. Check the administrator, database connection and event data before retrying.");
  process.exit(1);
});
