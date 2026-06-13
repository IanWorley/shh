# shh-mcp

**Zero-Knowledge Secrets Manager for MCP AI Agents** — Run commands with secrets without ever exposing values to the agent.

> The CLI command is still `shh`. The package name on npm is `shh-mcp`.

`shh` keeps API keys, tokens, and credentials encrypted locally. Any MCP-compatible agent (Claude, Cursor, Kiro, Continue, Windsurf, etc.) only ever sees secret *names* and optional *descriptions*. Real values are injected only into a child process at runtime.

**Agents**: see `AGENTS.md` for installation and tool usage instructions.

## ✨ Features

- Zero-knowledge to agents: secret values never appear in MCP responses or logs
- One-time session unlock with master passphrase (secrets stay in RAM only)
- Optional human-readable descriptions so agents understand what each secret is for
- Agent can call `describe_secret` to add context for future runs
- Cross-platform: Windows, macOS, Linux
- Full shell support (`&&`, `|`, `>`, etc.) via `shell` parameter
- Pure Node.js, no external crypto libraries

## 📦 Installation

### From source (recommended for now)

```bash
git clone https://github.com/yourname/shh-mcp.git
cd shh-mcp
npm install
npm run build
npm link
```

After linking, the `shh` command is available globally.

### With npx (no install)

```bash
npx shh-mcp init
npx shh-mcp set OPENAI_API_KEY sk-...
npx shh-mcp mcp serve
```

npx downloads the package on demand. The vault (`~/.shh/vault`) is still created in your home directory.

### Future (once published on npm)

```bash
npm install -g shh-mcp
```

Then run commands with:

```bash
shh init
shh set NAME VALUE
shh mcp serve
```

## 🚀 Quick Start

### 1. Initialize the vault

```bash
shh init
```

You will be prompted to create a master passphrase (min 8 chars). This encrypts `~/.shh/vault`.

### 2. Store a secret

```bash
shh set OPENAI_API_KEY sk-...
```

### 3. (Optional) Add a description so the agent knows what it is

```bash
shh describe OPENAI_API_KEY "OpenAI API key for GPT-4o calls in production"
```

Agents see this description via the `list_secrets` tool.

### 4. Start the MCP server

```bash
shh mcp serve
```

Any MCP client discovers `shh` via stdio and can now call the three tools below.

## 🛠 MCP Tools (for any MCP agent)

### `list_secrets`
Returns every secret name + its optional description.  
**Never returns values.**

### `describe_secret`
```json
{
  "name": "OPENAI_API_KEY",
  "description": "Primary OpenAI key used for all model calls"
}
```
Agents can self-document secrets for better future context.

### `run_with_secrets`
The core tool. Example call:

```json
{
  "command": "node",
  "args": ["script.js"],
  "env": { "OPENAI_API_KEY": "OPENAI_API_KEY" },
  "shell": false,
  "cwd": "/Users/you/project",
  "timeoutMs": 120000
}
```

- `env` maps environment variable names → secret names
- `shell: true` (or `"bash"`, `"zsh"`, `"powershell"`, etc.) enables chaining
- Output object contains `exitCode`, `stdout`, `stderr` — zero secret leakage

## 🔐 Security Model

- Vault location: `~/.shh/vault` (0600 permissions)
- Encryption: AES-256-GCM + scrypt KDF (no external deps)
- Secrets decrypted only while `mcp serve` is running
- Agent never receives plaintext values — only names + descriptions
- Child processes receive secrets in their environment; parent never logs them

## 📋 CLI Reference

| Command                    | Description                                      |
|---------------------------|--------------------------------------------------|
| `shh init`                | Create vault + set master passphrase             |
| `shh set NAME VALUE`      | Store a secret                                   |
| `shh describe NAME TEXT`  | Add/update agent-facing description              |
| `shh list`                | Show all secret names (+ descriptions if set)    |
| `shh mcp serve`           | Start MCP stdio server for any MCP agent         |

## 🧠 Tips for Agents

See `AGENTS.md` for the complete agent-focused guide, including exact tool schemas and recommended workflow.

Quick version:
- Always call `list_secrets` first.
- Use `describe_secret` to leave helpful context.
- Prefer explicit `env` mapping.
- Use `shell: "bash"` (or preferred shell) for pipelines.

## 🛡️ Requirements

- Node.js ≥ 20
- Any MCP-compatible AI agent (Claude, Cursor, Kiro, Continue, etc.)

## 📄 License

MIT

---

Built for any MCP agent • Fully local • Zero secret leakage

*Current version: 0.1.0 — fully functional prototype*
