# AGENTS.md — shh-mcp for MCP Agents

This document tells any MCP-compatible agent (Claude, Cursor, Kiro, Continue, etc.) how to install and use **shh** (npm package: `shh-mcp`), the zero-knowledge secrets manager.

## What is shh?

`shh` lets you run shell commands and scripts that need API keys, tokens, or passwords **without ever seeing the actual secret values**.

- You only ever receive secret **names** and optional **descriptions**.
- Real values are injected into a child process environment only.
- The parent process (and therefore the agent) never receives plaintext secrets.

## Core Guarantees

- Secret values **never** appear in any tool response or log.
- Secrets live only in RAM while the MCP server is running.
- You can call `describe_secret` to attach helpful context for future agents.
- Fully local — no cloud, no external services.

## Installation (for the human user)

The human must run these steps once:

```bash
git clone https://github.com/yourname/shh-mcp.git
cd shh-mcp
npm install
npm run build
npm link          # makes `shh` available globally
```

Or with npx (no permanent install):

```bash
npx shh-mcp init
npx shh-mcp set OPENAI_API_KEY sk-...
```

Then initialize the vault:

```bash
shh init
shh set OPENAI_API_KEY sk-...
shh describe OPENAI_API_KEY "Primary OpenAI key for GPT-4o"
```

## Starting the MCP Server

The human (or agent via a launcher) must start:

```bash
shh mcp serve
```

This process speaks MCP over stdio. Once running, the following tools become available to you.

## Available Tools

### 1. `list_secrets`

**Purpose**: Discover what secrets exist and why they exist.

**Input**: `{}` (no parameters)

**Output**: JSON array of objects:

```json
[
  { "name": "OPENAI_API_KEY", "description": "Primary OpenAI key for GPT-4o" },
  { "name": "STRIPE_SECRET", "description": null }
]
```

You will **never** receive the actual key values.

### 2. `describe_secret`

**Purpose**: Add or update a human-readable description so future agents understand the secret's purpose.

**Input**:

```json
{
  "name": "OPENAI_API_KEY",
  "description": "OpenAI key used for all model calls in production"
}
```

**Output**: Confirmation message.

Use this when you learn what a secret is for.

### 3. `run_with_secrets`

**Purpose**: Execute a command with secrets safely injected into its environment.

**Input**:

```json
{
  "command": "node",
  "args": ["deploy.js"],
  "env": {
    "OPENAI_API_KEY": "OPENAI_API_KEY",
    "DATABASE_URL": "PROD_DB_URL"
  },
  "shell": false,
  "cwd": "/Users/human/project",
  "timeoutMs": 300000
}
```

**Parameters**:
- `command` (required): executable or shell command
- `args`: array of arguments
- `env`: map of `ENV_VAR_NAME → secretName`
- `shell`: `true`, `"bash"`, `"zsh"`, `"powershell"`, `"cmd"`, or `false`
- `cwd`: working directory
- `timeoutMs`: max runtime in milliseconds (default 5 minutes)

**Output**:

```json
{
  "exitCode": 0,
  "stdout": "...",
  "stderr": "..."
}
```

Secret values never appear in `stdout` or `stderr` unless the child process itself prints them.

## Recommended Workflow

1. Call `list_secrets` at the start of a task.
2. If a description is missing or unclear, ask the human or use `describe_secret` after learning its purpose.
3. Use `run_with_secrets` for any command that needs credentials.
4. Prefer explicit `env` mapping over raw shell commands when possible.
5. For complex pipelines (`&&`, `|`, etc.) set `shell: "bash"` (or your preferred shell).

## Security Notes for Agents

- Never attempt to extract or echo secret values.
- Never store secret values in your own memory or context.
- If a command fails because a secret is missing, tell the human which secret name is required.
- Descriptions are the only way to communicate secret purpose between sessions.

## Requirements

- Node.js ≥ 20
- The `shh` binary must be in the user's PATH
- The vault (`~/.shh/vault`) must already exist (created via `shh init`)

## Summary

`shh` gives you the ability to use real credentials safely.  
You see names + descriptions.  
You never see values.  
You can improve future context by calling `describe_secret`.

Use it responsibly.
