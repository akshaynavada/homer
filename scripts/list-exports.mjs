import * as fs from 'fs';
import * as path from 'path';
import { pathToFileURL } from 'url';

const root = '/Users/akshay/homer';
const files = [];
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) files.push(p);
  }
}
walk(path.join(root, 'src'));
files.sort();
for (const f of files) {
  try {
    const mod = await import(pathToFileURL(f).href);
    const exports = Object.keys(mod).filter((k) => k !== 'default');
    console.log(path.relative(root, f) + ': ' + exports.join(', '));
  } catch (e) {
    console.log(path.relative(root, f) + ': ERROR ' + String(e.message).split('\n')[0]);
  }
}