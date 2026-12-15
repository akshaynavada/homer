#!/usr/bin/env node
// Dependency-free syntax check: run `node --check` on every .js file
// under src/, plus top-level main.js and preload.js when present.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');

function collectJsFiles(dir, acc) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') collectJsFiles(full, acc);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      acc.push(full);
    }
  }
  return acc;
}

const files = [];
const srcDir = path.join(root, 'src');
if (fs.existsSync(srcDir)) collectJsFiles(srcDir, files);
for (const extra of ['main.js', 'preload.js']) {
  const p = path.join(root, extra);
  if (fs.existsSync(p)) files.push(p);
}

let failures = 0;
for (const file of files) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    failures++;
    console.error(`FAIL: ${path.relative(root, file)}`);
    if (err.stderr) console.error(String(err.stderr).trim());
  }
}

if (failures > 0) {
  console.error(`${failures} file(s) failed syntax check`);
  process.exit(1);
}
console.log(`ok: ${files.length} files`);