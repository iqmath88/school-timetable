import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from './build.mjs';
const config=JSON.parse(await readFile(new URL('./stage-config.json',import.meta.url),'utf8'));
if(!process.argv[2])throw Error('Specify a new output directory');
await build(config,resolve(process.argv[2]));
