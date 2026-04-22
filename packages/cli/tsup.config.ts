import { defineConfig } from "tsup";

/// Dual build:
/// - `dist/index.js` — CLI binary with `#!/usr/bin/env node` shebang.
/// - `dist/sdk.js`   — importable library for admin backends. No shebang, with .d.ts.
export default defineConfig([
  {
    entry: ["src/index.ts"],
    format: ["esm"],
    target: "node20",
    platform: "node",
    clean: true,
    sourcemap: true,
    dts: false,
    splitting: false,
    shims: false,
    banner: { js: "#!/usr/bin/env node" },
  },
  {
    entry: ["src/sdk.ts"],
    format: ["esm"],
    target: "node20",
    platform: "node",
    clean: false,
    sourcemap: true,
    dts: true,
    splitting: false,
    shims: false,
  },
]);
