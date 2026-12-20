#!/usr/bin/env node
// 만화 대상 세트 목록: node tools/comic/sets.js [index.html]
// DIALOGUES·WORKBOOK의 모든 세트를 [{id, kind, lines:[영어 문장]}] JSON으로 출력한다.
// 영어 문장만 모은다(한글이 섞인 문자열은 버림) — 그림 요청문에 한국어가 들어가지 않게.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const file = process.argv[2] || path.join(__dirname, '..', '..', 'index.html');
const src = fs.readFileSync(file, 'utf8');
const grab = (re, name) => { const m = src.match(re); if (!m) { console.error('추출 실패: ' + name); process.exit(2); } return m[0]; };
const ctx = {}; vm.createContext(ctx);
vm.runInContext([
  grab(/const DIALOGUES = \[[\s\S]*?\n\];\n/, 'DIALOGUES'),
  grab(/const WORKBOOK = \[[\s\S]*?\n\];\n/, 'WORKBOOK'),
  'this.out={DIALOGUES,WORKBOOK};'
].join('\n'), ctx);
const { DIALOGUES, WORKBOOK } = ctx.out;

const HANGUL = /[ㄱ-힝]/;
function english(obj, out = []) {
  if (typeof obj === 'string') {
    const s = obj.trim();
    if (s.length > 2 && !HANGUL.test(s) && /[A-Za-z]/.test(s) && /\s/.test(s) && !out.includes(s)) out.push(s);
  } else if (Array.isArray(obj)) obj.forEach(x => english(x, out));
  else if (obj && typeof obj === 'object') for (const [k, v] of Object.entries(obj)) if (k !== 'id' && k !== 'topic' && k !== 'type') english(v, out);
  return out;
}

const sets = [];
for (const D of DIALOGUES) {
  const lines = (D.lines || []).map(l => `${l.sp === 'miller' ? 'Miller' : 'Sarah'}: ${l.t}`);
  sets.push({ id: D.id, kind: 'dialogue', lines });
}
for (const W of WORKBOOK) sets.push({ id: W.id, kind: 'workbook', lines: english(W).slice(0, 12) });

const ids = new Set();
for (const s of sets) {
  if (!/^[a-z0-9-]+$/.test(s.id) || ids.has(s.id)) { console.error('잘못되거나 중복된 id: ' + s.id); process.exit(3); }
  ids.add(s.id);
  if (!s.lines.length) { console.error('영어 문장이 없는 세트: ' + s.id); process.exit(4); }
}
process.stdout.write(JSON.stringify(sets, null, 1) + '\n');
