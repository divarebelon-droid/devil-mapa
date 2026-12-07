import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT=path.dirname(fileURLToPath(import.meta.url));
export const ENCODING_SOURCE_FILES=Object.freeze(['index.html','enhance.js','stories-copy.js','stories-copy.css','stories-design.mjs','stories-collection.mjs','stories-design.css','strategy-intelligence.mjs','history-view.mjs','creation-hub.js','creation-hub.css','portal.js','profile-learning.js']);
const MOJIBAKE=/(?:\u00c3[\u0080-\u02ff]|\u00c2[\u0080-\u02ff]|\u00e2[\u0080-\u02ff]{2}|\u00f0[\u0080-\u02ff]{2,3}|\u00ef\u00bf[\u0080-\u02ff]|\uFFFD)/u;
const BROKEN_ACCENT_WORD=/(?:\?udio|grava\?\?o|v\?deos|refer\?ncia|an\?lise|conte\?do|cria\?\?o|N\?o|poss\?vel)/u;
export function findEncodingProblems(source,file=''){const issues=[];if(file.endsWith('.html')&&!/<meta\s+charset=["']utf-8["']/i.test(source))issues.push('HTML missing UTF-8 declaration');for(const [index,line] of String(source).split(/\r?\n/).entries()){if(MOJIBAKE.test(line))issues.push('line '+(index+1)+': possible mojibake or replacement character');if(BROKEN_ACCENT_WORD.test(line))issues.push('line '+(index+1)+': possible question-mark accent corruption')}return issues}
export function checkDevilEncoding(root=ROOT){const issues=[];for(const file of ENCODING_SOURCE_FILES){const source=fs.readFileSync(path.join(root,file),'utf8');for(const issue of findEncodingProblems(source,file))issues.push(file+': '+issue)}return issues}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const issues=checkDevilEncoding();if(issues.length){console.error(issues.join('\n'));process.exitCode=1}else console.log('Encoding check passed for '+ENCODING_SOURCE_FILES.length+' interface files.')}
