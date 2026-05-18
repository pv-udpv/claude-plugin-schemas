# claude-plugin-schemas

Strict **JSON Schema Draft 2020-12** validation pack for AI-agent plugin manifests:

| Schema | What it validates | Upstream spec |
|---|---|---|
| [`schemas/claude-plugin.schema.json`](schemas/claude-plugin.schema.json) | `.claude-plugin/plugin.json` | [Claude Code Plugins Reference v2026-05-12](https://code.claude.com/docs/en/plugins-reference) |
| [`schemas/claude-marketplace.schema.json`](schemas/claude-marketplace.schema.json) | `.claude-plugin/marketplace.json` | [Claude Code Plugin Marketplaces v2026-05-05](https://code.claude.com/docs/en/plugin-marketplaces) |
| [`schemas/chatgpt-apps-sdk.schema.json`](schemas/chatgpt-apps-sdk.schema.json) | ChatGPT Apps SDK MCP-server app manifest | [developers.openai.com/apps-sdk](https://developers.openai.com/apps-sdk/build/mcp-server) |
| [`schemas/chatgpt-ai-plugin.schema.json`](schemas/chatgpt-ai-plugin.schema.json) | Legacy `.well-known/ai-plugin.json` | [openai/plugins-quickstart](https://github.com/openai/plugins-quickstart/blob/main/.well-known/ai-plugin.json) |

All schemas are `additionalProperties: false` at the top level (strict), use `$defs` for shared types, and ship with [example manifests](examples/) that round-trip through [Ajv 2020](https://ajv.js.org/json-schema.html#draft-2020-12).

## Quick start

```bash
npm install
npm run validate
```

Reference a schema from your own manifest for editor autocomplete + on-save validation:

```jsonc
{
  "$schema": "https://raw.githubusercontent.com/pv-udpv/claude-plugin-schemas/main/schemas/claude-plugin.schema.json",
  "name": "my-plugin"
}
```

## What's enforced (by file)

### `claude-plugin.schema.json` — the plugin manifest

| Constraint | Why |
|---|---|
| **`name` is the only required field** | Matches the spec — `name` is the sole required key in `plugin.json` |
| **`name` ≈ kebab-case** (`^[a-z0-9]+(-[a-z0-9]+)*$`) | Spec: "kebab-case, no spaces" |
| **`version` is strict SemVer** | Spec: "Semantic version" — full SemVer 2.0 regex |
| **`repository` is a string URL, not an object** | Documented validation trap — object form fails Claude Code's loader |
| **`author.name` required, `email` / `url` optional** | Matches author sub-object spec |
| **Component paths must start with `./`** | Spec: "All paths must be relative to plugin root and start with `./`" |
| **`agents` is `.md` file paths only** | Spec explicitly forbids directory strings: must be an array of individual files |
| **`hooks` event names are an enum of 31 lifecycle events** | Encoded as `patternProperties` matching the documented set (`SessionStart`, `Setup`, …, `SessionEnd`) |
| **Hook `type` ∈ `{command,http,mcp_tool,prompt,agent}`** | Spec lists exactly these five types |
| **`mcpServers` entries require `command`**, allow `args`, `env`, `cwd` | Standard MCP server shape |
| **`lspServers` entries require `command` + `extensionToLanguage`** | Per spec; transport limited to `stdio`/`socket` |
| **`experimental.themes` / `experimental.monitors`** nested namespace | Mirrors the documented `experimental.*` keys |
| **`userConfig` entry**: `type` ∈ `{string,number,boolean,directory,file}`, `title` + `description` required | Per User Configuration Schema |
| **`userConfig` conditional rules** via `if/then`: <br>• `min`/`max` only on `type:number`<br>• `multiple` only on `type:string`<br>• `boolean/directory/file` types reject all three | Encodes the implicit semantics so you can't put `min:0` on a `boolean` |
| **`channels[].server` must be a string** referencing an `mcpServers` key | Spec: "Must match a key in `mcpServers`" — referential integrity is documentary only (JSON Schema can't cross-validate keys; see [Caveats](#caveats)) |
| **`dependencies[]` is either a string or `{name, version}` object** | Both forms documented |

### `claude-marketplace.schema.json` — the registry

| Constraint | Why |
|---|---|
| **`name`, `owner`, `plugins` are required** | Spec required fields |
| **`name` cannot use any of 8 reserved marketplace names** | `claude-code-marketplace`, `claude-code-plugins`, `claude-plugins-official`, `anthropic-marketplace`, `anthropic-plugins`, `agent-skills`, `knowledge-work-plugins`, `life-sciences` — encoded as `not.enum` |
| **`owner.name` required, `email` optional** | Per owner sub-spec |
| **Plugin entries require `name` + `source`** | Spec required fields per entry |
| **Plugin entries allow any `plugin.json` field + `category`, `tags`, `strict`** | Spec: "any field from the plugin manifest schema, plus marketplace-specific fields" — top-level `additionalProperties: true` on the entry permits this |
| **`source` is a discriminated union over 5 source types** | `relative-path-string` \| `github` \| `url` \| `git-subdir` \| `npm`, distinguished by `source` literal |
| **`github.repo` matches `owner/repo` shorthand** | GitHub-style identifier regex |
| **`*.sha` is a 7-40 char hex** | Git SHA constraint |
| **`git-subdir.path` is required** | Distinguishes from `url` source |
| **`npm.package` is required**, `version` is a string range, `registry` is a URL | Standard npm fields |
| **`strict` defaults to `true`** | Spec default — controls whether `plugin.json` is authoritative |
| **`metadata.pluginRoot`** validated for backwards-compat | Spec: prepended to relative plugin sources |
| **`allowCrossMarketplaceDependenciesOn`** as a unique string array | Spec field for cross-marketplace dependency whitelisting |

### `chatgpt-apps-sdk.schema.json` — OpenAI Apps SDK

| Constraint | Why |
|---|---|
| **`server.name` + `server.version` required** | Apps SDK constructor metadata |
| **`resources[].mimeType` is a const `text/html;profile=mcp-app`** | The `RESOURCE_MIME_TYPE` constant — no other value is valid |
| **`resources[].uri` starts with `ui://`** | App-resource URI scheme |
| **`_meta.ui.domain` required for submission** | Spec: "Required for submission. The unique domain where the widget is hosted" |
| **`_meta.ui.csp.connectDomains` + `resourceDomains` required**, `frameDomains` optional | Per CSP allowlist spec |
| **Tool requires `name`, `description`, `inputSchema`** | Apps SDK tool registration |
| **`annotations`** validates `readOnlyHint`, `destructiveHint`, `openWorldHint` semantics (booleans, restricted set) | The three documented hints — submission reviewers check these match tool behavior |
| **`_meta.ui.visibility` ⊆ `["model","app"]`** | Spec-allowed visibility scopes |
| **`_meta.openai/fileParams` is `string[]`** | File-reference declaration |

### `chatgpt-ai-plugin.schema.json` — legacy `ai-plugin.json`

| Constraint | Why |
|---|---|
| **All 10 top-level fields required**: `schema_version`, `name_for_human`, `name_for_model`, `description_for_human`, `description_for_model`, `auth`, `api`, `logo_url`, `contact_email`, `legal_info_url` | Quickstart manifest treats them all as required |
| **`schema_version` is `const "v1"`** | The only documented value |
| **`name_for_human` ≤ 50 chars**, **`description_for_human` ≤ 120**, **`description_for_model` ≤ 8000** | Documented per [OpenAI community thread on prompt budget](https://community.openai.com/t/how-are-the-ai-plugin-json-and-openapi-spec-converted-into-the-prompt-for-chatgpt/187838) |
| **`auth` is a discriminated union** over `none` / `user_http` / `service_http` / `oauth` | Each variant locks its own required fields |
| **`oauth.authorization_content_type` ∈ `{application/json, application/x-www-form-urlencoded}`** | Documented allowed values |
| **`api.type` is `const "openapi"`** | Only documented type |
| **`logo_url`, `legal_info_url`, `api.url`** are `format: uri` | Standard format validation |
| **`contact_email`** is `format: email` | Standard format validation |

## Strict-mode behavior (cross-schema constraint)

The `strict` flag on a marketplace plugin entry interacts with `plugin.json` semantically. The schemas can validate each manifest independently, but the relationship is enforced at **load time** by Claude Code:

| `strict` | What it means | What to enforce in code/CI |
|---|---|---|
| `true` (default) | `plugin.json` is the authority. Marketplace entry **supplements** it. Both sources are merged. | Allow component fields in both files; merge them in a post-validation step. |
| `false` | Marketplace entry **is** the entire definition. Any `plugin.json` with component declarations is a conflict and the plugin **fails to load**. | After validating both files, your pipeline should reject any plugin where `strict: false` AND `plugin.json` declares `commands`/`agents`/`skills`/`hooks`/`mcpServers`/`lspServers`/`outputStyles`. |

A reference Python check is in `scripts/strict-cross-check.md` (todo — open an issue if needed).

## Caveats

- **Cross-file referential integrity** (`channels[].server` → `mcpServers[key]`, marketplace plugin source paths existing on disk, `dependencies[].name` actually being installable) is **not** expressible in pure JSON Schema. Add a second-stage check in your build script.
- **SemVer ranges** in `dependencies[].version` and `npm.version` are validated as **strings**, not parsed. Use [`semver`](https://www.npmjs.com/package/semver) for range validation.
- **`outputSchema`** on Apps SDK tools is intentionally permissive (`type: object`); it can itself be any valid JSON Schema (Zod-compiled or hand-written).
- **`hooks` inline shape** is documented loosely upstream; the schema accepts any of the five hook types and additional fields via `additionalProperties: true` on each entry.

## Reusing schemas elsewhere

The `$id` of each schema points at its raw GitHub URL on `main`. To use them as remote `$ref` targets:

```jsonc
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$ref": "https://raw.githubusercontent.com/pv-udpv/claude-plugin-schemas/main/schemas/claude-plugin.schema.json"
}
```

Tools that resolve `$schema` URLs (VS Code's JSON language server, IntelliJ, Ajv with `loadSchema`) will fetch and cache them automatically.

## Mapping across the three plugin platforms

| Concept | Claude Code | ChatGPT Apps SDK | Legacy ChatGPT Plugin |
|---|---|---|---|
| Identity | `plugin.json` `name` | `server.name` | `name_for_model` |
| Human label | `description` | (per-tool `description`) | `name_for_human` + `description_for_human` |
| Model prompt | (skills + commands content) | per-tool `description` | `description_for_model` (8K char budget) |
| Capability registry | components in `plugin.json` | `resources[]` + `tools[]` | `api.url` → OpenAPI spec |
| Distribution registry | `marketplace.json` | OpenAI submission form | OpenAI plugin store |
| Auth | env / `userConfig.sensitive` | OAuth via OpenAI app config | `auth` discriminated union |
| Sandboxing / safety | hook permission events | `readOnlyHint` / `destructiveHint` / `openWorldHint` | `auth.type` |
| UI | n/a (CLI) | App resources with CSP allowlists | Logo URL only |

## License

[MIT](LICENSE)
