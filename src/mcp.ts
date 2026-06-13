import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { loadVault, decryptVault, encryptVault, saveVault, vaultExists } from './vault.js';
import { promptPassphrase } from './prompt.js';
import { spawn } from 'child_process';

let unlockedSecrets: Record<string, { value: string; description?: string }> | null = null;
let currentPassphrase: string | null = null;

async function ensureUnlocked() {
  if (unlockedSecrets) return unlockedSecrets;
  if (!vaultExists()) {
    throw new Error('No vault. Run `shh init` first.');
  }
  const passphrase = await promptPassphrase();
  const vault = loadVault();
  const secrets = decryptVault(vault, passphrase);
  unlockedSecrets = secrets;
  currentPassphrase = passphrase;
  return secrets;
}

function saveSecrets(secrets: any) {
  if (!currentPassphrase) throw new Error('Session not unlocked');
  const vault = encryptVault(secrets, currentPassphrase);
  saveVault(vault);
  unlockedSecrets = secrets;
}

const server = new Server(
  {
    name: 'shh',
    version: '0.1.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'list_secrets',
        description: 'List available secret names and their descriptions (values never exposed)',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'describe_secret',
        description: 'Add or update a helpful description for a secret so future agents have better context',
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Secret name' },
            description: { type: 'string', description: 'Meaningful description for agents' },
          },
          required: ['name', 'description'],
        },
      },
      {
        name: 'run_with_secrets',
        description: 'Run a command with secrets injected into its environment only. Secret values never leave this process.',
        inputSchema: {
          type: 'object',
          properties: {
            command: { type: 'string' },
            args: { type: 'array', items: { type: 'string' } },
            env: {
              type: 'object',
              additionalProperties: { type: 'string' },
              description: 'Map of ENV_VAR_NAME to secret name',
            },
            shell: { type: ['boolean', 'string'] },
            cwd: { type: 'string' },
            timeoutMs: { type: 'number', default: 300000 },
          },
          required: ['command'],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === 'list_secrets') {
    const secrets = await ensureUnlocked();
    const result = Object.entries(secrets).map(([n, entry]) => ({
      name: n,
      description: entry.description || null,
    }));
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  }

  if (name === 'describe_secret') {
    const { name: secretName, description } = args as { name: string; description: string };
    const secrets = await ensureUnlocked();
    if (!secrets[secretName]) {
      throw new Error(`Secret '${secretName}' does not exist`);
    }
    secrets[secretName].description = description;
    saveSecrets(secrets);
    return { content: [{ type: 'text', text: `Description set for '${secretName}'` }] };
  }

  if (name === 'run_with_secrets') {
    const secrets = await ensureUnlocked();
    const { command, args: cmdArgs = [], env = {}, shell = false, cwd, timeoutMs = 300000 } = args as any;

    const childEnv = { ...process.env };
    for (const [envVar, secretName] of Object.entries(env)) {
      if (secrets[secretName as string]) {
        childEnv[envVar] = secrets[secretName as string].value;
      }
    }

    return new Promise((resolve) => {
      const child = spawn(command, cmdArgs, {
        env: childEnv,
        cwd,
        shell,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      let stdout = '';
      let stderr = '';
      const timer = setTimeout(() => {
        child.kill();
        resolve({
          content: [{ type: 'text', text: JSON.stringify({ error: 'timeout', stdout, stderr }) }],
        });
      }, timeoutMs);

      child.stdout.on('data', (d) => (stdout += d));
      child.stderr.on('data', (d) => (stderr += d));

      child.on('close', (code) => {
        clearTimeout(timer);
        resolve({
          content: [
            {
              type: 'text',
              text: JSON.stringify({ exitCode: code, stdout, stderr }),
            },
          ],
        });
      });
    });
  }

  throw new Error(`Unknown tool: ${name}`);
});

export async function startMcpServer() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
