#!/usr/bin/env node
// 앱이 말하는 문장 전체를 JSON으로 출력: node tools/audio/list.js > lines.json  (playwright 필요)
const {chromium}=require('playwright'),path=require('path');
(async()=>{
  const b=await chromium.launch(),p=await b.newPage();
  await p.goto('file://'+path.resolve(__dirname,'../../index.html'));
  console.log(JSON.stringify(await p.evaluate(()=>audioManifest()),null,1));
  await b.close();
})().catch(e=>{console.error(e);process.exit(1);});
