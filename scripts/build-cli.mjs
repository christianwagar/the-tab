import { chmodSync, mkdirSync } from "node:fs";
import * as esbuild from "esbuild";

mkdirSync("packages/cli/dist", { recursive: true });

await esbuild.build({
  entryPoints: ["packages/cli/src/main.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  outfile: "packages/cli/dist/tab.js",
  banner: { js: "#!/usr/bin/env node" },
  legalComments: "none",
});

chmodSync("packages/cli/dist/tab.js", 0o755);
