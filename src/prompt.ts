import { createInterface } from 'readline';
import { stdin as input, stdout as output } from 'process';

export async function promptPassphrase(message = 'Enter master passphrase: '): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input, output, terminal: true });
    const onData = (char: string) => {
      char = char + '';
      switch (char) {
        case '\n':
        case '\r':
        case '\u0004':
          input.removeListener('data', onData);
          break;
        default:
          output.clearLine(0);
          output.cursorTo(0);
          output.write(message + '*'.repeat(rl.line.length));
          break;
      }
    };
    input.on('data', onData);
    rl.question(message, (answer: string) => {
      rl.close();
      input.removeListener('data', onData);
      resolve(answer);
    });
  });
}

export async function promptPassphraseConfirm(): Promise<string> {
  const pass1 = await promptPassphrase('Create master passphrase: ');
  const pass2 = await promptPassphrase('Confirm master passphrase: ');
  if (pass1 !== pass2) {
    throw new Error('Passphrases do not match');
  }
  if (pass1.length < 8) {
    throw new Error('Passphrase must be at least 8 characters');
  }
  return pass1;
}
