/**
 * Builds public/widget/: the chat + call widget for other sites.
 * Run: npm run build:widget (also part of npm run build).
 * - Tailwind CSS for the widget's components, adapted for a shadow root;
 * - an ES module (widget.js) plus chunks loaded on demand: the voice SDK
 *   (~340 KB) only downloads when the visitor starts a call;
 * - minified, no source maps (the source stays private);
 * - NEXT_PUBLIC_* values baked in at build time, like Next.js does.
 */
import { config } from "dotenv";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { build } from "esbuild";
import { toShadowCss } from "../lib/embed/shadowCss";

config({ path: ".env.local", quiet: true });

const TMP = ".widget-build";
const OUT = "public/widget";
rmSync(OUT, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });

execFileSync(
  "npx",
  [
    "@tailwindcss/cli",
    "-i",
    "embed/widget.css",
    "-o",
    `${TMP}/widget.css`,
    "--minify",
  ],
  { stdio: "inherit" },
);
const css = toShadowCss(readFileSync(`${TMP}/widget.css`, "utf8"));

const publicEnv = Object.fromEntries(
  Object.entries(process.env)
    .filter(([k]) => k.startsWith("NEXT_PUBLIC_"))
    .map(([k, v]) => [`process.env.${k}`, JSON.stringify(v ?? "")]),
);
for (const k of [
  "NEXT_PUBLIC_VAPI_PUBLIC_KEY",
  "NEXT_PUBLIC_VAPI_ASSISTANT_ID",
  "NEXT_PUBLIC_VAPI_MOCK",
])
  publicEnv[`process.env.${k}`] ??= '""';

await build({
  entryPoints: ["embed/widget.tsx"],
  outdir: OUT,
  entryNames: "widget",
  chunkNames: "chunk-[hash]",
  bundle: true,
  splitting: true,
  minify: true,
  format: "esm",
  target: "es2020",
  jsx: "automatic",
  sourcemap: false,
  legalComments: "none",
  logLevel: "error",
  define: {
    ...publicEnv,
    "process.env.NODE_ENV": '"production"',
    "process.env": "{}",
  },
  plugins: [
    {
      name: "widget-css",
      setup(b) {
        b.onResolve({ filter: /^virtual:widget-css$/ }, () => ({
          path: "widget-css",
          namespace: "widget-css",
        }));
        b.onLoad({ filter: /.*/, namespace: "widget-css" }, () => ({
          contents: css,
          loader: "text",
        }));
      },
    },
  ],
});

for (const f of readdirSync(OUT))
  console.log(
    `${OUT}/${f}: ${(statSync(`${OUT}/${f}`).size / 1024).toFixed(0)} KB`,
  );
console.log(`(css inside widget.js: ${(css.length / 1024).toFixed(0)} KB)`);
