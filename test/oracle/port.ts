// Builds the TS page for the harness: src/main.ts bundled as an IIFE (jsdom runs no module
// scripts) and inlined where index.html loads the module (T-U05).
import { resolve } from "node:path";
import { build, type Rolldown } from "vite";
import { read, root } from "../helpers/paths";
import { inlineScript, replaceOnce } from "./harness";

const MODULE_TAG = '<script type="module" src="/src/main.ts"></script>';
let cache: Promise<string> | undefined;

export function portHtml(): Promise<string> {
  cache ??= (async () => {
    const out = (await build({
      root,
      logLevel: "silent",
      build: {
        write: false,
        minify: false,
        lib: { entry: resolve(root, "src/main.ts"), formats: ["iife"], name: "superfund" },
      },
    })) as Rolldown.RolldownOutput | Rolldown.RolldownOutput[];
    const outputs = (Array.isArray(out) ? out : [out]).flatMap((o) => o.output);
    const chunk = outputs.find((o) => o.type === "chunk");
    if (chunk?.type !== "chunk") throw new Error("no JS chunk in the IIFE build");
    return replaceOnce(read("index.html"), MODULE_TAG, inlineScript(chunk.code));
  })();
  return cache;
}
