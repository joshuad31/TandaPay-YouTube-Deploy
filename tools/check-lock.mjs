#!/usr/bin/env node
// Fails if any locked test file differs from test/contract/locked/LOCK.sha256.
// Only the owner relocks (node tools/check-lock.mjs --relock), never the builder.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "test", "contract", "locked");
const lockPath = join(dir, "LOCK.sha256");
// Hash with LF line endings so a Windows checkout (CRLF) gives the same result.
const hash = (f) => createHash("sha256").update(readFileSync(join(dir, f), "utf8").replace(/\r\n/g, "\n")).digest("hex");
const files = readdirSync(dir).filter((f) => f.endsWith(".sol")).sort();
if (process.argv.includes("--relock")) {
  writeFileSync(lockPath, files.map((f) => `${hash(f)}  ${f}`).join("\n") + "\n");
  console.log(`relocked: ${files.length} files`); process.exit(0);
}
const listed = new Map(readFileSync(lockPath, "utf8").trim().split(/\r?\n/).map((l) => { const [h, f] = l.split(/\s+/); return [f, h]; }));
const problems = [];
for (const f of files) if (!listed.has(f)) problems.push(`added: ${f}`); else if (listed.get(f) !== hash(f)) problems.push(`edited: ${f}`);
for (const f of listed.keys()) if (!files.includes(f)) problems.push(`removed: ${f}`);
if (problems.length) { console.error("LOCK FAILED\n" + problems.join("\n")); process.exit(1); }
console.log(`lock ok: ${files.length} locked files unchanged`);
