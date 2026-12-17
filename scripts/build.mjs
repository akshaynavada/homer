// Build script: bundles src/main.js with esbuild into dist/homer.js.
// Usage: node scripts/build.mjs [--minify]
import { build } from 'esbuild';

const minify = process.argv.includes('--minify');

try {
  const result = await build({
    entryPoints: ['src/main.js'],
    bundle: true,
    format: 'esm',
    outfile: 'dist/homer.js',
    minify,
    sourcemap: !minify,
    target: ['es2020'],
  });
  console.log('Build succeeded:', result.outputFiles?.length ?? 1, 'file(s) written');
} catch (err) {
  console.error('Build failed:', err.message);
  process.exit(1);
}