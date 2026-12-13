// Bundles the 3D code and three.js into app/nidhi3d.js. The result is committed, so building the app needs none of this.
// Usage: node web3d/build.mjs [folder-with-node_modules]   (needs three and rolldown, for example: npm i three rolldown)
import { copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const modules = resolve(process.argv[2] || join(here, '..', 'node_modules'));
const { build } = await import(pathToFileURL(join(modules, 'rolldown/dist/index.mjs')).href);
await build({
  input: join(here, 'index.js'), resolve: { modules: [modules] },
  output: { file: join(here, '..', 'app', 'nidhi3d.js'), format: 'iife', minify: true },
});
copyFileSync(join(modules, 'three/LICENSE'), join(here, '..', 'app', 'three-LICENSE.txt'));
console.log('Wrote app/nidhi3d.js');
