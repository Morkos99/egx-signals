import fs from 'fs';
import { PDFParse } from 'pdf-parse';
const file = process.argv[2];
const out = process.argv[3];
const p = new PDFParse({ data: fs.readFileSync(file) });
const r = await p.getText();
fs.writeFileSync(out, r.text);
console.log('pages', r.total ?? r.pages?.length, 'chars', r.text.length);
await p.destroy();
