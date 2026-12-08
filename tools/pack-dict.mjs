// Packs ENABLE (public domain) + our supplement into a prefix-compressed list.
// Format: for each word, one char (48 + shared-prefix length, max 35) then the suffix.
// Words are lowercase a-z, so marker chars never collide with letters.
import fs from 'node:fs';
const base = fs.readFileSync('data/enable1.txt', 'utf8').split(/\s+/);
const extra = fs.readFileSync('data/supplement.txt', 'utf8').split(/\s+/);
const words = [...new Set([...base, ...extra].map((w) => w.trim().toLowerCase()).filter((w) => /^[a-z]+$/.test(w)))].sort();
let prev = '';
let out = '';
for (const w of words) {
  let p = 0;
  while (p < prev.length && p < w.length && prev[p] === w[p] && p < 35) p++;
  out += String.fromCharCode(48 + p) + w.slice(p);
  prev = w;
}
fs.writeFileSync('src/shared/words.txt', out);
console.log(`${words.length} words, ${out.length} chars`);
