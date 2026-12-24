// Evaluates one-line helpers straight from the legacy script's source, so model tests can
// cross-check the port against the oracle's own code (T-M01–T-M04).
import { read } from "./paths";

const src = read("legacy/index.html");

/** Source of `const NAME=...;` or `,NAME=...;`, up to the end of its line. */
export function legacySource(name: string): string {
  const m = new RegExp(`(?:const |,)${name}=(.*?);\\n`).exec(src);
  if (!m?.[1]) throw new Error(`legacy helper ${name} not found`);
  return m[1];
}

/** Evaluate a legacy helper with the given free variables in scope. */
export function legacyFn<T>(name: string, scope: Record<string, unknown> = {}): T {
  const keys = Object.keys(scope);
  return new Function(...keys, `return (${legacySource(name)});`)(
    ...keys.map((k) => scope[k]),
  ) as T;
}
