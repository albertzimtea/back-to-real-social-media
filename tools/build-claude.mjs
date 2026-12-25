// Bundles Anthropic's official library into one file the extension can load.
// Run in this folder: npm install, then npm run build.
import { build } from "esbuild";

await build({
  stdin: {
    contents: `
      export { default as Anthropic } from "@anthropic-ai/sdk";
      export { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
    `,
    resolveDir: import.meta.dirname,
  },
  outfile: new URL("../vendor/anthropic.js", import.meta.url).pathname,
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "chrome120",
  minify: true,
  legalComments: "eof",
});
