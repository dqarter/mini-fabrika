// Mosquitto'yu projenin mosquitto.conf dosyasıyla başlatır (npm run broker).
// Program başka yerdeyse: MOSQUITTO_EXE ortam değişkeni.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const exe = process.env.MOSQUITTO_EXE ?? 'C:\\Program Files\\Mosquitto\\mosquitto.exe';
const conf = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'mosquitto.conf');

const broker = spawn(exe, ['-v', '-c', conf], { stdio: 'inherit' });
broker.on('error', (err) => {
  console.error(`Mosquitto başlatılamadı (${exe}): ${err.message}`);
  process.exitCode = 1;
});
broker.on('exit', (code) => {
  process.exitCode = code ?? 0;
});
