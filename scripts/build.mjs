import './validate.cjs';
import { build } from 'esbuild';
import { zipSync } from 'fflate';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';

await rm('PluginZip.zip', { force: true });
await rm('dist', { force: true, recursive: true });
await mkdir('dist');
const files = {};
for (const asset of ['manifest.json', 'index.html', 'App.css', 'logo.svg', 'logo.png', 'screenshot.png']) {
  files[asset] = await readFile(`public/${asset}`);
}
const readme = await readFile('README.md', 'utf8');
files['LICENSE.txt'] = await readFile('LICENSE.txt');
files['README.md'] = Buffer.from(readme.replaceAll('](public/', ']('));
let notices = await readFile('THIRD_PARTY_NOTICES.txt', 'utf8');
for (const name of ['react', 'react-dom', 'scheduler', 'object-assign', 'mitt', 'nanoid', 'underscore', 'zod']) {
  const license = name === 'object-assign' ? 'license' : 'LICENSE';
  notices += `\n${name}\n${await readFile(`node_modules/${name}/${license}`, 'utf8')}\n`;
}
files['THIRD_PARTY_NOTICES.txt'] = Buffer.from(notices);

for (const [name, entry] of Object.entries({ index: 'index.ts', result: 'result.tsx' })) {
  const { outputFiles } = await build({
    entryPoints: [`src/widgets/${entry}`],
    bundle: true,
    minify: true,
    target: 'es2020',
    format: 'iife',
    define: { 'process.env.NODE_ENV': '"production"' },
    write: false,
  });
  const bundle = outputFiles[0].contents;
  files[`${name}-sandbox.js`] = bundle;
  files[`${name}.js`] = Buffer.concat([Buffer.from('const IMPORT_META = import.meta;\n'), bundle]);
}
for (const [name, content] of Object.entries(files)) await writeFile(`dist/${name}`, content);
await writeFile('PluginZip.zip', zipSync(files));
console.log('Built dist/ and PluginZip.zip');
