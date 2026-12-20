/*
  Lets Node's own test runner import the app's TypeScript the way Next.js does:
  - "@/x" means "src/x" (the paths alias in tsconfig.json);
  - an import with no file extension finds the .ts file, or index.ts in a folder;
  - "next/server" finds next/server.js (Next.js resolves this itself in a real build).
  Node removes the types itself (--experimental-strip-types). No build step and no test framework.
*/
import { existsSync, statSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve as resolvePath } from "node:path";

const src = resolvePath(dirname(fileURLToPath(import.meta.url)), "../src");
const isFile = (p) => existsSync(p) && statSync(p).isFile();

export async function resolve(specifier, context, next) {
  if (/^next\/[\w-]+$/.test(specifier)) return next(`${specifier}.js`, context);

  const alias = specifier.startsWith("@/");
  const relative = specifier.startsWith("./") || specifier.startsWith("../");
  if ((alias || relative) && context.parentURL?.startsWith("file:") && !context.parentURL.includes("/node_modules/")) {
    const base = alias ? resolvePath(src, specifier.slice(2)) : resolvePath(dirname(fileURLToPath(context.parentURL)), specifier);
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, resolvePath(base, "index.ts")]) {
      if (!isFile(candidate)) continue;
      const found = await next(pathToFileURL(candidate).href, context);
      // The app's files are ES modules. Say so, or Node has to guess for each file.
      return candidate.endsWith(".ts") ? { ...found, format: "module-typescript" } : found;
    }
  }
  return next(specifier, context);
}
