import { createClient, type User } from "@supabase/supabase-js";
import { loadEnvConfig } from "@next/env";

const PAGE_SIZE = 1000;
const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_PROVIDER = /^[a-z0-9_-]{1,32}$/;

interface AuthInspectionSummary {
  generatedAt: string;
  readOnly: true;
  pagesRead: number;
  totalUsers: number;
  uuidShapedUidCount: number;
  nonUuidUidCount: number;
  usersWithEmail: number;
  usersWithVerifiedEmail: number;
  usersWithUnsupportedProvider: number;
  usersWithUnknownProvider: number;
  usersByProvider: Record<string, number>;
}

function providerSet(user: User): Set<string> {
  const providers = new Set<string>();
  const identities = Array.isArray(user.identities) ? user.identities : [];
  for (const identity of identities) {
    if (typeof identity.provider !== "string") continue;
    const normalized = identity.provider.trim().toLowerCase();
    providers.add(SAFE_PROVIDER.test(normalized) ? normalized : "other");
  }

  const metadata = user.app_metadata;
  if (providers.size === 0 && metadata && typeof metadata === "object") {
    const listed = "providers" in metadata ? metadata.providers : undefined;
    if (Array.isArray(listed)) {
      for (const provider of listed) {
        if (typeof provider !== "string") continue;
        const normalized = provider.trim().toLowerCase();
        providers.add(SAFE_PROVIDER.test(normalized) ? normalized : "other");
      }
    }
    if (providers.size === 0 && "provider" in metadata && typeof metadata.provider === "string") {
      const normalized = metadata.provider.trim().toLowerCase();
      providers.add(SAFE_PROVIDER.test(normalized) ? normalized : "other");
    }
  }
  return providers;
}

async function main(): Promise<void> {
  loadEnvConfig(process.cwd());
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Supabase URL and server-only SUPABASE_SERVICE_ROLE_KEY must be configured.");
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
  const summary: AuthInspectionSummary = {
    generatedAt: new Date().toISOString(),
    readOnly: true,
    pagesRead: 0,
    totalUsers: 0,
    uuidShapedUidCount: 0,
    nonUuidUidCount: 0,
    usersWithEmail: 0,
    usersWithVerifiedEmail: 0,
    usersWithUnsupportedProvider: 0,
    usersWithUnknownProvider: 0,
    usersByProvider: {},
  };
  let expectedTotal: number | undefined;
  let expectedLastPage: number | undefined;

  for (let page = 1; expectedLastPage === undefined || page <= expectedLastPage; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: PAGE_SIZE });
    if (error) throw new Error("Supabase Auth user listing failed; no data was written.");
    if (!Number.isSafeInteger(data.total) || !Number.isSafeInteger(data.lastPage)) {
      throw new Error("Supabase did not return a verifiable Auth count; no data was written.");
    }
    if (expectedTotal !== undefined && data.total !== expectedTotal) {
      throw new Error("The Auth account count changed during inspection; repeat after account activity settles.");
    }
    if (expectedLastPage !== undefined && data.lastPage !== expectedLastPage) {
      throw new Error("The Auth page count changed during inspection; repeat after account activity settles.");
    }

    expectedTotal = data.total;
    expectedLastPage = data.lastPage;
    summary.pagesRead += 1;

    for (const user of data.users) {
      summary.totalUsers += 1;
      if (typeof user.id === "string" && UUID_SHAPE.test(user.id)) summary.uuidShapedUidCount += 1;
      else summary.nonUuidUidCount += 1;
      if (typeof user.email === "string" && user.email.length > 0) summary.usersWithEmail += 1;
      if (typeof user.email_confirmed_at === "string" && user.email_confirmed_at.length > 0) {
        summary.usersWithVerifiedEmail += 1;
      }

      const providers = providerSet(user);
      if (providers.size === 0) summary.usersWithUnknownProvider += 1;
      if (Array.from(providers).some((provider) => provider !== "email")) {
        summary.usersWithUnsupportedProvider += 1;
      }
      for (const provider of Array.from(providers)) {
        summary.usersByProvider[provider] = (summary.usersByProvider[provider] ?? 0) + 1;
      }
    }
  }

  if (expectedTotal === undefined || summary.totalUsers !== expectedTotal) {
    throw new Error("The paginated Auth count did not match Supabase; no summary was emitted.");
  }

  console.log(JSON.stringify(summary, null, 2));
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unexpected read-only Auth inspection failure.";
  console.error(message);
  process.exitCode = 1;
});
