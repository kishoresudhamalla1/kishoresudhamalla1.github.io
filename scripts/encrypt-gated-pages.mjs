// Password-gates specific built pages with StatiCrypt, run as a postbuild
// step. The password comes only from the GATE_PASSWORD env var (set as a
// GitHub Actions secret in CI, or exported locally for testing) - it is
// never hardcoded or committed. If the env var is unset, encryption is
// skipped with a warning so `npm run build` still works for everyone else.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url)) + "/..";
const DIST = path.join(ROOT, "dist");

const GATED_PAGES = [
  "work/time-management/index.html",
  "work/flows-journeys-playbooks/index.html",
  "work/design-ops/index.html",
];

const password = process.env.GATE_PASSWORD;

if (!password) {
  console.warn(
    "\n[encrypt-gated-pages] GATE_PASSWORD is not set - skipping StatiCrypt encryption.\n" +
      "The following pages are being built UNPROTECTED:\n" +
      GATED_PAGES.map((p) => `  - ${p}`).join("\n") +
      "\nSet GATE_PASSWORD (a GitHub Actions secret in CI, or an exported env var locally) to gate them.\n",
  );
  process.exit(0);
}

for (const relPage of GATED_PAGES) {
  const absDir = path.dirname(path.join(DIST, relPage));
  const fileName = path.basename(relPage);
  if (!existsSync(path.join(absDir, fileName))) {
    console.warn(`[encrypt-gated-pages] Skipping missing file: ${relPage}`);
    continue;
  }
  execFileSync(
    "npx",
    ["staticrypt", fileName, "-d", ".", "--short", "-c", "false"],
    { cwd: absDir, env: { ...process.env, STATICRYPT_PASSWORD: password }, stdio: "inherit" },
  );
  console.log(`[encrypt-gated-pages] Encrypted: ${relPage}`);
}
