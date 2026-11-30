// Fails when a concept holds visible words of its own. Every word a person reads comes from src/data.ts, so the
// nine layouts cannot drift apart. It reads JSX text nodes and the common text attributes in src/layouts, src/kit and
// in the shared baseline.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const src = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const roots = [join(src, 'layouts'), join(src, 'baseline'), join(src, 'kit')];
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.tsx')) files.push(p);
  }
};
roots.forEach(walk);

// A JSX text node with a real word (3 letters or more), or a text attribute written as a literal.
const TEXT = />\s*([^<>{}]*[A-Za-z]{3,}[^<>{}]*)\s*</g;
const ATTR = /\b(aria-label|title|alt|placeholder)="([^"]*[A-Za-z]{3,}[^"]*)"/g;
const problems = [];
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    const code = line.replace(/\/\/.*$/, '');
    if (
      /^\s*(import|export|const|let|type|interface|return|function|\}|\)|\/\*|\*)/.test(
        code,
      ) &&
      !code.includes('</')
    )
      return;
    for (const re of [TEXT, ATTR]) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(code))) {
        const text = (m[2] ?? m[1]).trim();
        if (/=>|===|&&|\|\||\?\s|:\s/.test(text)) continue; // code, not copy
        problems.push(`${relative(src, file)}:${i + 1}: "${text}"`);
      }
    }
  });
}
if (problems.length > 0) {
  console.error(
    `Copy found in a layout (move it to src/data.ts):\n- ${problems.join('\n- ')}`,
  );
  process.exit(1);
}
console.log(`no-copy: ${files.length} concept files hold no copy`);
