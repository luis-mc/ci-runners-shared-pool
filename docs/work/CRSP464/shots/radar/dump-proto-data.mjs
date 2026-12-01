// Dumps the prototype's demo data (src/data.ts of the prototype tree) to JSON. Node 24 strips the types itself.
// Usage: node dump-proto-data.mjs <apps/console-concepts dir> <out.json>
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [dir, out] = process.argv.slice(2);
const { data } = await import(pathToFileURL(resolve(dir, 'src/data.ts')).href);
writeFileSync(out, JSON.stringify(data));
console.log(`proto data: ${out}`);
