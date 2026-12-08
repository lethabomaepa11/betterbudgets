import { pathToFileURL } from "node:url";

const fixtureOrigin = "https://offline-preview.invalid";
const fixtures = {
  DATABASE_URL: "postgresql://fixture:fixture@127.0.0.1:1/offline_preview",
  NEXT_PUBLIC_SERVER_URL: fixtureOrigin,
  BETTER_AUTH_URL: fixtureOrigin,
  CORS_ORIGIN: fixtureOrigin,
  GROQ_API_KEY: "invalid-offline-preview-no-provider",
  GROQ_MODEL: "offline-preview-no-provider",
};

export function vercelBuildBlockReason(env) {
  if (env.VERCEL !== "1" || !env.VERCEL_GIT_COMMIT_REF) {
    return "Missing Vercel Git build metadata. Refusing to build.";
  }
  const branch = env.VERCEL_GIT_COMMIT_REF;
  const fixtureBranch = env.BETTERBUDGETS_OFFLINE_PREVIEW_BRANCH;
  if (env.VERCEL_ENV === "production" && env.VERCEL_TARGET_ENV === "production") {
    return branch === "main" && !fixtureBranch
      ? null
      : "Production builds must come from main without a preview fixture marker.";
  }
  if (env.VERCEL_ENV !== "preview" || env.VERCEL_TARGET_ENV !== "preview" || branch === "main") {
    return "Only standard preview branches and production main are supported.";
  }
  if (fixtureBranch !== branch) {
    return "Preview requires a branch-specific offline fixture marker. See MIGRATION_GUIDE.md.";
  }
  for (const [key, fixture] of Object.entries(fixtures)) {
    if (env[key] !== fixture) return `Preview requires the offline fixture for ${key}.`;
  }
  if (!/^betterbudgets-offline-preview-[0-9a-f]{64}$/.test(env.BETTER_AUTH_SECRET ?? "")) {
    return "Preview requires a dedicated offline Better Auth fixture secret.";
  }
  return null;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const reason = vercelBuildBlockReason(process.env);
  if (reason) {
    console.error(reason);
    process.exitCode = 1;
  } else {
    console.log("Vercel deployment environment passed validation.");
  }
}
