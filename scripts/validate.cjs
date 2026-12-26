// Use the SDK CLI's parser directly so extracted sources work outside Git.
const { parseManifest } = require('@remnote/plugin-sdk/dist/lib');
const manifest = require('../public/manifest.json');
const pkg = require('../package.json');
const result = parseManifest(manifest);
if (!result.success) {
  console.error(result.errors);
  process.exit(1);
}
const { major, minor, patch } = manifest.version;
if (manifest.id !== pkg.name || manifest.author !== pkg.author || `${major}.${minor}.${patch}` !== pkg.version) {
  throw new Error('Manifest and package identity do not match');
}
console.log('Manifest: OK');
