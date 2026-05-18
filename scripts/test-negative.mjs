#!/usr/bin/env node
// Negative-test suite: confirms every strict constraint actually rejects bad input.
import { readFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const load = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats.default(ajv);

const pluginV = ajv.compile(load("schemas/claude-plugin.schema.json"));
const marketV = ajv.compile(load("schemas/claude-marketplace.schema.json"));
const aiPluginV = ajv.compile(load("schemas/chatgpt-ai-plugin.schema.json"));
const appsSdkV = ajv.compile(load("schemas/chatgpt-apps-sdk.schema.json"));

const cases = [
  // claude plugin
  ["plugin: name with space rejected", pluginV, { name: "my plugin" }, false],
  ["plugin: missing name rejected",     pluginV, {}, false],
  ["plugin: repository as object rejected", pluginV, { name: "x", repository: { url: "https://x" } }, false],
  ["plugin: agents as dir string rejected", pluginV, { name: "x", agents: "./agents/" }, false],
  ["plugin: agents as .md file accepted", pluginV, { name: "x", agents: "./agents/foo.md" }, true],
  ["plugin: hooks invalid event rejected", pluginV,
    { name: "x", hooks: { NotARealEvent: [{ type: "command", command: "echo" }] } }, false],
  ["plugin: hook type out of enum rejected", pluginV,
    { name: "x", hooks: { SessionStart: [{ type: "bogus" }] } }, false],
  ["plugin: userConfig min on boolean rejected", pluginV,
    { name: "x", userConfig: { F: { type: "boolean", title: "t", description: "d", min: 0 } } }, false],
  ["plugin: userConfig number with min/max accepted", pluginV,
    { name: "x", userConfig: { N: { type: "number", title: "t", description: "d", min: 0, max: 10 } } }, true],
  ["plugin: lspServer wrong transport rejected", pluginV,
    { name: "x", lspServers: { ls: { command: "x", extensionToLanguage: { go: "go" }, transport: "websocket" } } }, false],
  ["plugin: path missing ./ rejected", pluginV, { name: "x", skills: "skills/" }, false],

  // marketplace
  ["mp: reserved name rejected", marketV,
    { name: "claude-plugins-official", owner: { name: "x" }, plugins: [] }, false],
  ["mp: missing owner rejected", marketV, { name: "ok", plugins: [] }, false],
  ["mp: plugin missing source rejected", marketV,
    { name: "ok", owner: { name: "x" }, plugins: [{ name: "p" }] }, false],
  ["mp: github source needs repo", marketV,
    { name: "ok", owner: { name: "x" }, plugins: [{ name: "p", source: { source: "github" } }] }, false],
  ["mp: bad sha rejected", marketV,
    { name: "ok", owner: { name: "x" }, plugins: [{ name: "p", source: { source: "github", repo: "a/b", sha: "ZZZ" } }] }, false],
  ["mp: relative-path string source accepted", marketV,
    { name: "ok", owner: { name: "x" }, plugins: [{ name: "p", source: "./plugins/p" }] }, true],
  ["mp: git-subdir without path rejected", marketV,
    { name: "ok", owner: { name: "x" }, plugins: [{ name: "p", source: { source: "git-subdir", url: "https://x" } }] }, false],
  ["mp: npm without package rejected", marketV,
    { name: "ok", owner: { name: "x" }, plugins: [{ name: "p", source: { source: "npm" } }] }, false],

  // legacy ai-plugin
  ["ai: wrong schema_version rejected", aiPluginV, {
    schema_version: "v2",
    name_for_human: "n", name_for_model: "n",
    description_for_human: "d", description_for_model: "d",
    auth: { type: "none" }, api: { type: "openapi", url: "https://x/o.yaml" },
    logo_url: "https://x/l.png", contact_email: "a@b.c", legal_info_url: "https://x/legal"
  }, false],
  ["ai: oauth missing authorization_url rejected", aiPluginV, {
    schema_version: "v1",
    name_for_human: "n", name_for_model: "n",
    description_for_human: "d", description_for_model: "d",
    auth: { type: "oauth", client_url: "https://x", scope: "x", authorization_content_type: "application/json", verification_tokens: { openai: "t" } },
    api: { type: "openapi", url: "https://x/o.yaml" },
    logo_url: "https://x/l.png", contact_email: "a@b.c", legal_info_url: "https://x/legal"
  }, false],
  ["ai: bad authorization_content_type rejected", aiPluginV, {
    schema_version: "v1",
    name_for_human: "n", name_for_model: "n",
    description_for_human: "d", description_for_model: "d",
    auth: { type: "oauth", client_url: "https://x", scope: "x", authorization_url: "https://x/t", authorization_content_type: "text/xml", verification_tokens: { openai: "t" } },
    api: { type: "openapi", url: "https://x/o.yaml" },
    logo_url: "https://x/l.png", contact_email: "a@b.c", legal_info_url: "https://x/legal"
  }, false],

  // apps sdk
  ["sdk: wrong mimeType rejected", appsSdkV, {
    server: { name: "x", version: "1.0.0" },
    resources: [{ name: "r", uri: "ui://x.html", mimeType: "text/html" }]
  }, false],
  ["sdk: resource uri must start with ui:// ", appsSdkV, {
    server: { name: "x", version: "1.0.0" },
    resources: [{ name: "r", uri: "https://x", mimeType: "text/html;profile=mcp-app" }]
  }, false],
  ["sdk: tool visibility outside enum rejected", appsSdkV, {
    server: { name: "x", version: "1.0.0" },
    tools: [{
      name: "t", description: "d", inputSchema: { type: "object" },
      _meta: { ui: { resourceUri: "ui://x", visibility: ["public"] } }
    }]
  }, false]
];

let pass = 0, fail = 0;
for (const [label, fn, data, expected] of cases) {
  const actual = fn(data);
  const ok = actual === expected;
  if (ok) { pass++; console.log(`PASS  ${label}`); }
  else { fail++; console.log(`FAIL  ${label}  expected=${expected} got=${actual}`); }
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
