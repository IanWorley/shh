#!/usr/bin/env node
import { Command } from 'commander';
import { encryptVault, saveVault, loadVault, decryptVault, vaultExists, getVaultPath } from './vault.js';
import { promptPassphrase, promptPassphraseConfirm } from './prompt.js';
import { startMcpServer } from './mcp.js';

const program = new Command();

program
  .name('shh')
  .description('Zero-knowledge secrets manager for any MCP AI agent - run commands with secrets without exposing values to agents')
  .version('0.1.0');

program
  .command('init')
  .description('Initialize the encrypted vault')
  .action(async () => {
    if (vaultExists()) {
      console.error('Vault already exists at', getVaultPath());
      process.exit(1);
    }
    try {
      const passphrase = await promptPassphraseConfirm();
      const vault = encryptVault({}, passphrase);
      saveVault(vault);
      console.log('Vault initialized at', getVaultPath());
    } catch (err: any) {
      console.error(err.message);
      process.exit(1);
    }
  });

program
  .command('set <name> <value>')
  .description('Store a secret')
  .action(async (name, value) => {
    if (!vaultExists()) {
      console.error('No vault found. Run `shh init` first.');
      process.exit(1);
    }
    try {
      const passphrase = await promptPassphrase();
      const vault = loadVault();
      const secrets = decryptVault(vault, passphrase);
      secrets[name] = { value };
      const newVault = encryptVault(secrets, passphrase);
      saveVault(newVault);
      console.log(`Secret '${name}' stored.`);
    } catch (err: any) {
      console.error(err.message);
      process.exit(1);
    }
  });

program
  .command('describe <name> <description>')
  .description('Add or update a helpful description for a secret (visible to agents for context)')
  .action(async (name, description) => {
    if (!vaultExists()) {
      console.error('No vault found. Run `shh init` first.');
      process.exit(1);
    }
    try {
      const passphrase = await promptPassphrase();
      const vault = loadVault();
      const secrets = decryptVault(vault, passphrase);
      if (!secrets[name]) {
        console.error(`Secret '${name}' not found. Use \`shh set\` first.`);
        process.exit(1);
      }
      secrets[name].description = description;
      const newVault = encryptVault(secrets, passphrase);
      saveVault(newVault);
      console.log(`Description set for '${name}'.`);
    } catch (err: any) {
      console.error(err.message);
      process.exit(1);
    }
  });

program
  .command('list')
  .description('List stored secret names')
  .action(async () => {
    if (!vaultExists()) {
      console.error('No vault found. Run `shh init` first.');
      process.exit(1);
    }
    try {
      const passphrase = await promptPassphrase();
      const vault = loadVault();
      const secrets = decryptVault(vault, passphrase);
      const names = Object.keys(secrets);
      if (names.length === 0) {
        console.log('No secrets stored.');
      } else {
        names.forEach(n => {
          const entry = secrets[n];
          const desc = entry.description ? ` — ${entry.description}` : '';
          console.log(`${n}${desc}`);
        });
      }
    } catch (err: any) {
      console.error(err.message);
      process.exit(1);
    }
  });

program
  .command('mcp')
  .description('MCP server commands')
  .command('serve')
  .description('Start the MCP server (stdio) for any MCP-compatible AI agent')
  .action(async () => {
    await startMcpServer();
  });

program.parse();
