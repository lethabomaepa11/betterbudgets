import assert from "node:assert/strict";
import test from "node:test";

import { vercelBuildBlockReason } from "./check-vercel-environment.mjs";

const branch = "fix/verified-vault-and-validation";
const preview = {
  VERCEL: "1",
  VERCEL_ENV: "preview",
  VERCEL_TARGET_ENV: "preview",
  VERCEL_GIT_COMMIT_REF: branch,
  BETTERBUDGETS_OFFLINE_PREVIEW_BRANCH: branch,
  DATABASE_URL: "postgresql://fixture:fixture@127.0.0.1:1/offline_preview",
  NEXT_PUBLIC_SERVER_URL: "https://offline-preview.invalid",
  BETTER_AUTH_URL: "https://offline-preview.invalid",
  CORS_ORIGIN: "https://offline-preview.invalid",
  GROQ_API_KEY: "invalid-offline-preview-no-provider",
  GROQ_MODEL: "offline-preview-no-provider",
  BETTER_AUTH_SECRET: "betterbudgets-offline-preview-" + "a".repeat(64),
};
const production = {
  VERCEL: "1",
  VERCEL_ENV: "production",
  VERCEL_TARGET_ENV: "production",
  VERCEL_GIT_COMMIT_REF: "main",
};

test("permits production main without a preview marker", () => {
  assert.equal(vercelBuildBlockReason(production), null);
});

test("permits only a preview with all offline fixtures", () => {
  assert.equal(vercelBuildBlockReason(preview), null);
});

test("fails closed for unconfigured or copied preview markers", () => {
  assert.match(vercelBuildBlockReason({ ...preview, BETTERBUDGETS_OFFLINE_PREVIEW_BRANCH: undefined }), /marker/);
  assert.match(vercelBuildBlockReason({ ...preview, VERCEL_GIT_COMMIT_REF: "new-branch" }), /marker/);
});

test("fails closed without deployment metadata or when the target is inconsistent", () => {
  assert.match(vercelBuildBlockReason({ ...preview, VERCEL: undefined }), /metadata/);
  assert.match(vercelBuildBlockReason({ ...preview, VERCEL_GIT_COMMIT_REF: undefined }), /metadata/);
  assert.match(vercelBuildBlockReason({ ...preview, VERCEL_TARGET_ENV: "qa" }), /supported/);
  assert.match(vercelBuildBlockReason({ ...production, VERCEL_TARGET_ENV: "preview" }), /supported/);
});

test("rejects production on other branches or with a preview marker", () => {
  assert.match(vercelBuildBlockReason({ ...production, VERCEL_GIT_COMMIT_REF: branch }), /main/);
  assert.match(vercelBuildBlockReason({ ...production, BETTERBUDGETS_OFFLINE_PREVIEW_BRANCH: branch }), /marker/);
});

for (const key of [
  "DATABASE_URL", "NEXT_PUBLIC_SERVER_URL", "BETTER_AUTH_URL", "CORS_ORIGIN",
  "GROQ_API_KEY", "GROQ_MODEL", "BETTER_AUTH_SECRET",
]) {
  test(`rejects an inherited or missing ${key} without exposing its value`, () => {
    const fake = "example-non-fixture";
    const reason = vercelBuildBlockReason({ ...preview, [key]: fake });
    assert.ok(reason);
    assert.ok(!reason.includes(fake));
    assert.ok(vercelBuildBlockReason({ ...preview, [key]: undefined }));
  });
}
