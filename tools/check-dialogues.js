#!/usr/bin/env node
// DIALOGUES · WORKBOOK 데이터 검사: node tools/check-dialogues.js [index.html]
// 구조 · 대체 정답(m.replace(slot,w)) · 변형 정답 · 응용(adapt) 정답 · 문법 휴리스틱을 검사한다.
// v0.4.0: 워크북 주제(fsi)는 대화문 개수 검사에서 빼고, WORKBOOK 12세트를 따로 검사한다.
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const file=process.argv[2]||path.join(__dirname,'..','index.html');
const src=fs.readFileSync(file,'utf8');
const grab=(re,name)=>{const m=src.match(re);if(!m){console.error('추출 실패: '+name);process.exit(2);}return m[0];};
// 앱과 같은 정규화 함수(norm)를 그대로 가져와 쓴다
const code=[
  grab(/const ONES=[^\n]+\n/,'ONES'),grab(/const TENS=[^\n]+\n/,'TENS'),
  grab(/function nw\(n\)\{[\s\S]*?\n\}\n/,'nw'),grab(/function norm\(s\)\{[\s\S]*?\n\}\n/,'norm'),
  grab(/const DIALOGUES = \[[\s\S]*?\n\];\n/,'DIALOGUES'),
  grab(/const TOPIC_NAME=[^\n]+\n/,'TOPIC_NAME'),
  grab(/const WORKBOOK = \[[\s\S]*?\n\];\n/,'WORKBOOK'),
  'this.out={DIALOGUES,TOPIC_NAME,WORKBOOK,norm};'
].join('\n');
const ctx={};vm.createContext(ctx);vm.runInContext(code,ctx);
const {DIALOGUES,TOPIC_NAME,WORKBOOK,norm}=ctx.out;
const WB_TOPIC='fsi';

const errs=[],warns=[];
const E=(id,msg)=>errs.push(`${id}: ${msg}`),W=(id,msg)=>warns.push(`${id}: ${msg}`);
const HANGUL=/[ㄱ-힝]/;
const KNOWN_CMD=/^(Ask me\.|Make it (negative|past|polite|a statement|plural|a command|positive)\.|Use '.+'\.)$/;
const AN_OK=/^(hour|honest|honor)/i, A_OK=/^(one|uni|use|usu|eu|u[a-z]i)/i;

function sentence(id,where,s){
  if(typeof s!=='string'||!s.trim()){E(id,`${where}: 빈 문장`);return;}
  if(HANGUL.test(s))E(id,`${where}: 영어 문장에 한글 포함 — ${s}`);
  if(!/^[A-Z]/.test(s))E(id,`${where}: 대문자로 시작하지 않음 — ${s}`);
  if(!/[.?!]$/.test(s))E(id,`${where}: 문장부호로 끝나지 않음 — ${s}`);
  if(/\s{2,}|\s[,.?!]/.test(s))E(id,`${where}: 공백 오류 — ${s}`);
  if(/[.?!] [a-z]/.test(s))E(id,`${where}: 문장 시작이 소문자 — ${s}`);
  let m;const reA=/\b([Aa]) ([A-Za-z]+)/g,reAn=/\b([Aa]n) ([A-Za-z]+)/g;
  while((m=reA.exec(s)))if(/^[aeiou]/i.test(m[2])&&!A_OK.test(m[2]))E(id,`${where}: 'a ${m[2]}' → an? — ${s}`);
  while((m=reAn.exec(s)))if(!/^[aeiou]/i.test(m[2])&&!AN_OK.test(m[2]))E(id,`${where}: 'an ${m[2]}' → a? — ${s}`);
  for(const part of s.split(/(?<=[.?!])\s+/)){const w=norm(part);for(let i=1;i<w.length;i++)if(w[i]===w[i-1]&&!['that','had'].includes(w[i]))E(id,`${where}: 단어 중복 '${w[i]}' — ${s}`);}
  const w=norm(s);
  if(w.length>14)W(id,`${where}: ${w.length}단어 — A2~B1 기준으로 김 — ${s}`);
}
// 두 문장의 단어 차이: 공통 앞뒤를 빼고 남은 구간
function diffSeg(a,b){
  let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;
  let j=0;while(j<a.length-i&&j<b.length-i&&a[a.length-1-j]===b[b.length-1-j])j++;
  return {from:a.slice(i,a.length-j),to:b.slice(i,b.length-j)};
}
const hasSeq=(hay,n)=>{for(let i=0;i+n.length<=hay.length;i++)if(n.every((w,k)=>hay[i+k]===w))return true;return !n.length;};

const ids=new Set(),perTopic={};
for(const d of DIALOGUES){
  const id=d.id||'(id 없음)';
  if(ids.has(id))E(id,'id 중복');ids.add(id);
  if(!TOPIC_NAME[d.topic])E(id,`알 수 없는 topic ${d.topic}`);
  if(d.topic===WB_TOPIC)E(id,`${WB_TOPIC}는 워크북 전용 주제 — DIALOGUES에 넣지 않음`);
  if(!new RegExp(`^${d.topic}-\\d{2}$`).test(id))E(id,'id 형식은 topic-NN');
  perTopic[d.topic]=(perTopic[d.topic]||0)+1;
  // 줄
  const L=d.lines||[];
  if(L.length<4||L.length>6)E(id,`줄 수 ${L.length} (4~6)`);
  L.forEach((l,i)=>{
    if(!['sarah','miller'].includes(l.sp))E(id,`L${i}: sp는 sarah/miller`);
    if(i&&l.sp===L[i-1].sp)E(id,`L${i}: 같은 화자가 연속`);
    sentence(id,`L${i}`,l.t);
  });
  if(!L.some(l=>l.sp==='sarah')||!L.some(l=>l.sp==='miller'))E(id,'두 화자가 모두 있어야 함');
  const allText=norm(L.map(l=>l.t).join(' '));
  // 새 어휘
  const v=d.v||[];
  if(v.length>3)E(id,`새 어휘 ${v.length}개 (3개 이내)`);
  v.forEach(x=>{
    if(!x.w||!x.k||!HANGUL.test(x.k))E(id,`어휘 형식 {w,k} — ${JSON.stringify(x)}`);
    const forms=String(x.w).replace(/[()]/g,' ').split(/\s{2,}|\s(?=\()/).join(' ').split(' ').filter(Boolean);
    const stems=norm(x.w.replace(/\(.*?\)/g,'')).map(t=>t.slice(0,4));
    const alt=(x.w.match(/\((.*?)\)/)||[])[1];
    const okStem=stems.some(st=>allText.some(t=>t.startsWith(st)))||(alt&&norm(alt).every(t=>allText.includes(t)));
    if(!okStem)W(id,`어휘 '${x.w}'가 대화문에 보이지 않음`);void forms;
  });
  // 드릴
  if(!(d.drills||[]).length)E(id,'drills 없음');
  (d.drills||[]).forEach((dr,di)=>{
    const where=`D${di}`,line=L[dr.line];
    if(!line){E(id,`${where}: line ${dr.line} 없음`);return;}
    const m=line.t,cnt=m.split(dr.slot).length-1;
    if(cnt!==1){E(id,`${where}: slot '${dr.slot}'이(가) 줄에 ${cnt}번 있음 (정확히 1번이어야 replace가 안전)`);return;}
    if(!Array.isArray(dr.o)||dr.o.length!==3)E(id,`${where}: 대체 큐는 3개`);
    const seen=new Set();
    (dr.o||[]).forEach((o,k)=>{
      const w2=`${where}-R${k}`;
      if(!o||!o.w||!o.k||!HANGUL.test(o.k)){E(id,`${w2}: 형식 {w,k}`);return;}
      if(HANGUL.test(o.w))E(id,`${w2}: 큐에 한글`);
      if(seen.has(o.w)||o.w===dr.slot)E(id,`${w2}: 큐 중복 '${o.w}'`);seen.add(o.w);
      const ans=m.replace(dr.slot,o.w);
      const atStart=m.indexOf(dr.slot)===0||/[.?!] $/.test(m.slice(0,m.indexOf(dr.slot)));
      if(atStart&&!/^[A-Z]/.test(o.w))E(id,`${w2}: 문장 첫머리 slot인데 큐가 소문자 — ${ans}`);
      if(!atStart&&/^[A-Z]/.test(o.w)&&/^[a-z]/.test(dr.slot))W(id,`${w2}: 문장 중간인데 큐가 대문자 — ${ans}`);
      sentence(id,w2,ans);
      // a/an: slot 바로 앞 관사와 큐 첫 글자
      const before=m.slice(0,m.indexOf(dr.slot)).match(/\b(an?) $/i);
      if(before){const vow=/^[aeiou]/i.test(o.w);if(before[1].toLowerCase()==='a'&&vow||before[1].toLowerCase()==='an'&&!vow)E(id,`${w2}: 관사 불일치 — ${ans}`);}
      if(norm(ans).join(' ')===norm(m).join(' '))E(id,`${w2}: 원문과 같음`);
    });
    if(!Array.isArray(dr.t)||dr.t.length!==2)E(id,`${where}: 변형은 2개`);
    (dr.t||[]).forEach(([cmd,ans],k)=>{
      const w2=`${where}-T${k}`;
      if(!KNOWN_CMD.test(cmd||''))E(id,`${w2}: 명령 형식 — ${cmd}`);
      sentence(id,w2,ans);
      const nt=norm(ans);
      if(nt.join(' ')===norm(m).join(' '))E(id,`${w2}: 원문과 같음`);
      if(cmd==='Ask me.'&&!/\?$/.test(ans))E(id,`${w2}: 질문형인데 ?로 끝나지 않음 — ${ans}`);
      if(cmd==='Ask me.'&&!/^(Do|Does|Did|Is|Are|Was|Were|Have|Has|Will|Would|Can|Could|Should|Shall|May)\b/.test(ans.replace(/^[^.?!]*[.!] /,'')))E(id,`${w2}: 질문형이 조동사로 시작하지 않음 — ${ans}`);
      if(cmd==='Make it negative.'&&!nt.some(t=>['not','never','no','nobody','nothing'].includes(t)))E(id,`${w2}: 부정어 없음 — ${ans}`);
      if(cmd==='Make it negative.'&&/\b(not|n't)\b.*\b(some)\b/.test(ans))W(id,`${w2}: 부정문의 some → any? — ${ans}`);
      if((cmd==='Make it a statement.'||cmd==='Make it positive.')&&!/\.$/.test(ans))E(id,`${w2}: 평서문은 .로 끝나야 함 — ${ans}`);
      if(cmd==='Make it positive.'&&nt.includes('not'))E(id,`${w2}: 긍정형에 not — ${ans}`);
      if(cmd==='Make it polite.'&&!nt.some(t=>['could','would','please','may'].includes(t)))E(id,`${w2}: 공손 표현 없음 — ${ans}`);
      if(cmd==='Make it a command.'&&/\?$/.test(ans))E(id,`${w2}: 명령문인데 질문 — ${ans}`);
      const u=(cmd||'').match(/^Use '(.+)'\.$/);
      if(u&&!hasSeq(nt,norm(u[1])))E(id,`${w2}: '${u[1]}'이(가) 정답에 없음 — ${ans}`);
      // 동사 일치 휴리스틱: Do/Does + 3인칭
      if(/^Does (I|you|we|they)\b/.test(ans)||/^Do (he|she|it)\b/.test(ans))E(id,`${w2}: 주어-조동사 불일치 — ${ans}`);
      if(/^(Did|Do|Does|Will|Can|Could|Should) (I|you|we|they|he|she|it|the \w+) (stayed|went|moved|lost|took|was|finished|checked)\b/.test(ans))E(id,`${w2}: 조동사 뒤 과거형 — ${ans}`);
    });
  });
  // 응용(adapt)
  const A=d.adapt||[];
  if(A.length<1||A.length>3)E(id,`adapt ${A.length}개 (2개 권장)`);
  A.forEach((a,k)=>{
    const where=`A${k}`,line=L[a.line];
    const cm=(a.cue||'').match(/^Replay with '(.+)'\.$/);
    if(!cm){E(id,`${where}: cue 형식은 Replay with '...'.`);return;}
    if(!line){E(id,`${where}: line ${a.line} 없음`);return;}
    sentence(id,where,a.ans);
    const cue=norm(cm[1]),at=norm(a.ans),lt=norm(line.t);
    if(!hasSeq(at,cue))E(id,`${where}: 큐 '${cm[1]}'이(가) 정답에 없음 — ${a.ans}`);
    const {from,to}=diffSeg(lt,at);
    if(!to.length||!from.length)E(id,`${where}: 원문에서 바뀐 구절이 없음 — ${a.ans}`);
    else{
      // 정답 = 원문 앞부분 + 큐 + 원문 뒷부분 이어야 한다 (큐 밖의 단어는 원문 그대로)
      let ok=false;
      for(let i=0;i+cue.length<=at.length&&!ok;i++){
        if(!cue.every((w,k)=>at[i+k]===w))continue;
        const P=at.slice(0,i),Q=at.slice(i+cue.length);
        ok=P.length+Q.length<lt.length&&P.every((w,k)=>lt[k]===w)&&Q.every((w,k)=>lt[lt.length-Q.length+k]===w);
      }
      if(!ok)E(id,`${where}: 큐 외의 단어도 바뀜 (${from.join(' ')} → ${to.join(' ')})`);
    }
    if(from.length>4)W(id,`${where}: 바뀐 구절이 김 (${from.join(' ')})`);
  });
  // 질문/요약
  if((d.qs||[]).length!==2)E(id,'qs는 2개');
  (d.qs||[]).forEach((q,k)=>{sentence(id,`Q${k}`,q);if(!/\?$/.test(q))E(id,`Q${k}: ?로 끝나지 않음`);});
  if(!d.k||!HANGUL.test(d.k))E(id,'k(한국어 요약) 없음');
}
for(const t of Object.keys(TOPIC_NAME))if(t!==WB_TOPIC&&perTopic[t]!==6)E(t,`대화문 ${perTopic[t]||0}개 (6개)`);
if(DIALOGUES.length!==24)E('ALL',`대화문 총 ${DIALOGUES.length}개 (24개)`);

// ───────── 워크북 (외교관 3초 패턴 반사) ─────────
const ko=(id,where,s)=>{if(typeof s!=='string'||!HANGUL.test(s))E(id,`${where}: 한국어 뜻 없음`);};
const BAD=[/\bdid(n'?t| not)? \w+ (sent|left|took|went|got|missed)\b/i,/\bdidn'?t (sent|left|took|went)\b/i,/\b(he|she|it) don'?t\b/i];
const wsent=(id,where,s)=>{sentence(id,where,s);for(const re of BAD)if(re.test(s))E(id,`${where}: 흔한 실수 형태 — ${s}`);};
const wbIds=new Set(),wbCount={slot:0,trans:0,resp:0,snow:0};let wbN=0;
if(!Array.isArray(WORKBOOK)||WORKBOOK.length!==12)E('WORKBOOK',`세트 ${WORKBOOK&&WORKBOOK.length}개 (12개)`);
(WORKBOOK||[]).forEach((w,i)=>{
  const id=w.id||`(${i})`;
  if(!/^fsi-\d{2}$/.test(id))E(id,'id 형식은 fsi-NN');
  if(id!==`fsi-${String(i+1).padStart(2,'0')}`)E(id,'id 순서');
  if(wbIds.has(id))E(id,'id 중복');wbIds.add(id);
  if(!(w.type in wbCount)){E(id,`알 수 없는 type ${w.type}`);return;}
  wbCount[w.type]++;
  ko(id,'title',w.title);
  if(w.type==='slot'){
    if((w.frame.match(/\[ \]/g)||[]).length!==1)E(id,'frame에 [ ]가 정확히 1번');
    if(!/\[ \][.?!]$/.test(w.frame))E(id,'슬롯은 끝에 있어야 함');
    if(w.fills.length<4||w.fills.length>5)E(id,`슬롯 ${w.fills.length}개 (4~5)`);
    const seen=new Set();
    w.fills.forEach(([f,k],j)=>{if(seen.has(f))E(id,`F${j}: 중복`);seen.add(f);wsent(id,`F${j}`,w.frame.replace('[ ]',f));ko(id,`F${j}`,k);wbN++;});
  }
  if(w.type==='trans'){
    if(w.seq.length!==4)E(id,'변형은 4연타(기본 포함 4문장)');
    w.seq.forEach(([s,k,cmd,chk],j)=>{
      wsent(id,`T${j}`,s);ko(id,`T${j}`,k);wbN++;
      const nt=norm(s);
      if(j===0){if(cmd)E(id,'T0은 기본문(명령 없음)');if(nt.includes('not'))E(id,'T0은 긍정문');return;}
      if(!cmd)E(id,`T${j}: 명령 없음`);
      if(cmd==='Negative.'&&!nt.includes('not'))E(id,`T${j}: 부정어 없음 — ${s}`);
      if(cmd==='Question.'&&!/\?$/.test(s))E(id,`T${j}: ?로 끝나지 않음 — ${s}`);
      if(chk&&!hasSeq(nt,norm(chk)))E(id,`T${j}: 큐 '${chk}'가 문장에 없음 — ${s}`);
      if(/Use '(.+)'/.test(cmd||'')&&!chk)E(id,`T${j}: Use '...' 명령인데 확인할 큐 없음`);
    });
  }
  if(w.type==='resp'){
    if(w.pairs.length!==3)E(id,'기습 응답은 3쌍');
    w.pairs.forEach(([q,as,qk,ak],j)=>{
      wsent(id,`Q${j}`,q);if(!/\?$/.test(q))E(id,`Q${j}: ?로 끝나지 않음`);
      if(!Array.isArray(as)||!as.length)E(id,`R${j}: 허용 답 없음`);
      (as||[]).forEach((a,n)=>{wsent(id,`R${j}.${n}`,a);wbN++;});
      ko(id,`Q${j}`,qk);ko(id,`R${j}`,ak);
    });
  }
  if(w.type==='snow'){
    if(w.steps.length!==4)E(id,'눈덩이는 4박자');
    w.steps.forEach(([s,k,add],j)=>{
      wsent(id,`S${j}`,s);ko(id,`S${j}`,k);wbN++;
      const nt=norm(s);
      if(j===0){if(nt.length>4)E(id,`S0 핵 문장이 김 (${nt.length}단어)`);return;}
      if(!add)E(id,`S${j}: 덧붙일 말 없음`);
      if(nt.length<=norm(w.steps[j-1][0]).length)E(id,`S${j}: 앞 문장보다 길지 않음`);
      for(const t of norm(String(add||'').replace(/,/g,' ')))if(!nt.includes(t))E(id,`S${j}: 덧붙일 말 '${t}'가 문장에 없음`);
    });
  }
});
for(const [t,n] of Object.entries(wbCount))if(n!==3)E('WORKBOOK',`${t} 세트 ${n}개 (3개)`);

warns.forEach(w=>console.log('⚠ '+w));
errs.forEach(e=>console.log('✗ '+e));
const n=DIALOGUES.reduce((a,d)=>a+(d.drills||[]).reduce((b,x)=>b+(x.o||[]).length+(x.t||[]).length,0)+(d.adapt||[]).length,0);
console.log(`\n대화문 ${DIALOGUES.length}개 · 줄 ${DIALOGUES.reduce((a,d)=>a+d.lines.length,0)}개 · 드릴/응용 정답 ${n}개 · 워크북 ${WORKBOOK.length}세트 정답 ${wbN}개 검사 — 오류 ${errs.length}, 경고 ${warns.length}`);
process.exit(errs.length?1:0);
