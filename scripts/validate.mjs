#!/usr/bin/env node
// Validate all example manifests against their schemas using Ajv 2020.
// Usage: node scripts/validate.mjs

import { readFileSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");

const pairs = [
  ["schemas/claude-plugin.schema.json",        "examples/claude-plugin.example.json"],
  ["schemas/claude-marketplace.schema.json",   "examples/claude-marketplace.example.json"],
  ["schemas/chatgpt-apps-sdk.schema.json",     "examples/chatgpt-apps-sdk.example.json"],
  ["schemas/chatgpt-ai-plugin.schema.json",    "examples/chatgpt-ai-plugin.example.json"],
];

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats.default(ajv);

let ok = true;
for (const [sp, ep] of pairs) {
  const schema = JSON.parse(readFileSync(join(root, sp), "utf8"));
  const data = JSON.parse(readFileSync(join(root, ep), "utf8"));
  const validate = ajv.compile(schema);
  const valid = validate(data);
  if (valid) {
    console.log(`PASS  ${ep}  ←  ${sp}`);
  } else {
    ok = false;
    console.log(`FAIL  ${ep}  ←  ${sp}`);
    for (const err of validate.errors ?? []) {
      console.log(`      ${err.instancePath || "/"}  ${err.message}  ${JSON.stringify(err.params)}`);
    }
  }
}

process.exit(ok ? 0 : 1);
