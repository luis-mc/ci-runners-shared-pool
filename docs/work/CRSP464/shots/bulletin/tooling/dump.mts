import { data } from '/tmp/claude-0/-home-user-ci-runners-shared-pool/f5f37dd0-e248-5b9a-ae4d-22f063bda81d/scratchpad/look76/apps/console-concepts/src/data.ts';
import { writeFileSync } from 'node:fs';
writeFileSync('/tmp/claude-0/-home-user-ci-runners-shared-pool/f5f37dd0-e248-5b9a-ae4d-22f063bda81d/scratchpad/proto-data.json', JSON.stringify(data, null, 1));
console.log(Object.keys(data));
console.log(Object.keys(data.jobsList ?? {}), (data as any).jobs?.length, (data as any).machines?.length);
