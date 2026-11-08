const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const [major, minor] = process.versions.node.split('.').map(Number);
if (!((major === 20 && minor >= 19) || (major === 22 && minor >= 12) || major >= 24)) {
  console.error('Please update Node.js LTS (20.19+, 22.12+ or 24+).'); process.exit(1);
}
const file = path.join(root, 'api', '.env');
if (!fs.existsSync(file)) {
  const text = fs.readFileSync(path.join(root, 'api', '.env.example'), 'utf8')
    .replace(/^JWT_SECRET=.*$/m, 'JWT_SECRET=' + crypto.randomBytes(48).toString('base64'))
    .replace(/^APP_URL=.*$/m, 'APP_URL=http://127.0.0.1:3000');
  fs.writeFileSync(file, text, { flag: 'wx' });
  console.log('Created api/.env. Configure SMTP/Gemini separately.');
}
console.log('Node.js ready. Existing .env preserved.');
