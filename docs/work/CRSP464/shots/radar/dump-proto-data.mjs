// Dumps the prototype's demo data (src/data.ts of the prototype tree) to JSON, with the pool graph's state at the moment
// the prototype shows under reduced motion (graph.ts REDUCED_AT): the map and the board read that state, so the app's
// fixture is built from it too. Node 24 strips the types itself.
// Usage: node dump-proto-data.mjs <apps/console-concepts dir> <out.json>
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [dir, out] = process.argv.slice(2);
const url = (f) => pathToFileURL(resolve(dir, f)).href;
const { data } = await import(url('src/data.ts'));
const g = await import(url('src/graph.ts'));
const n = g.eventsBy(data.graph, g.REDUCED_AT);
const live = g.liveAfter(data.graph, n);
writeFileSync(out, JSON.stringify({ ...data, graphLive: { ...live, t: n > 0 ? data.graph.events[n - 1].t : 0 } }));
console.log(`proto data: ${out}`);
