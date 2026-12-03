const {test}=require('node:test');
const assert=require('node:assert/strict');
const worker=()=>import('../worker.mjs').then(m=>m.default);
test('country policy is U.S.-only, respects GPC, never caches or exposes location',async()=>{
 const w=await worker();
 for(const [country,gpc,expected] of [['US',null,'us-opt-out'],['US','1','opt-in'],['GB',null,'opt-in'],['DE',null,'opt-in'],[undefined,null,'opt-in'],['XX',null,'opt-in']]){
  const r=new Request('https://mycybertutor.com/api/analytics-policy',{headers:gpc?{'Sec-GPC':gpc}:{}});Object.defineProperty(r,'cf',{value:{country}});
  const result=await w.fetch(r,{});assert.match(result.headers.get('cache-control'),/no-store/);assert.deepEqual(await result.json(),{mode:expected,version:1});
 }
 const fake=new Request('https://mycybertutor.com/api/analytics-policy?country=US',{headers:{'X-Country':'US'}});assert.equal((await (await w.fetch(fake,{})).json()).mode,'opt-in');
});
test('Sites ingress country header works when cf metadata is absent, without overriding it',async()=>{
 const w=await worker();
 for(const [header,cf,gpc,expected] of [['US',undefined,null,'us-opt-out'],['GB',undefined,null,'opt-in'],['XX',undefined,null,'opt-in'],['US','DE',null,'opt-in'],['US',undefined,'1','opt-in']]){
  const r=new Request('https://mycybertutor.com/api/analytics-policy',{headers:{'CF-IPCountry':header,...(gpc?{'Sec-GPC':gpc}:{})}});
  if(cf) Object.defineProperty(r,'cf',{value:{country:cf}});
  assert.equal((await (await w.fetch(r,{})).json()).mode,expected);
 }
});
test('static lessons come through the policy wrapper and the policy rejects writes',async()=>{
 const w=await worker();
 const response=await w.fetch(new Request('https://mycybertutor.com/lessons/how-dns-works/'),{});
 assert.equal(response.status,200);assert.match(await response.text(),/DNS/);
 assert.equal(response.headers.get('X-Frame-Options'),'DENY');
 assert.equal((await w.fetch(new Request('https://mycybertutor.com/api/analytics-policy',{method:'POST'}),{})).status,405);
});

test('missing pages serve a navigable 404; missing scripts keep their asset response',async()=>{
 const w=await worker();
 const env={ASSETS:{fetch:()=>new Response('Missing asset',{status:404})}};
 const missing=await w.fetch(new Request('https://mycybertutor.com/missing/lesson/'),env);
 assert.equal(missing.status,404);
 assert.match(missing.headers.get('content-type'),/text\/html/);
 const html=await missing.text();
 assert.match(html,/href="\/lessons\/"/);
 assert.match(html,/href="\/games\/"/);
 const head=await w.fetch(new Request('https://mycybertutor.com/missing/lesson/',{method:'HEAD'}),env);
 assert.equal(head.status,404);
 assert.equal(await head.text(),'');
 const asset=await w.fetch(new Request('https://mycybertutor.com/assets/missing.js'),env);
 assert.equal(asset.status,404);assert.equal(await asset.text(),'');
});

test('www redirects permanently before asset, method, API or page handling',async()=>{
 const w=await worker();
 for(const path of ['/', '/some/path?x=1', '/assets/ct-mark.svg?k=x%2By&k=z', '/robots.txt', '/sitemap.xml', '/api/analytics-policy', '//unchanged/path']){
  for(const method of ['GET','HEAD','POST']){
   const r=await w.fetch(new Request('http://www.mycybertutor.com'+path,{method}),{});
   assert.equal(r.status,301);
   assert.equal(r.headers.get('location'),'https://mycybertutor.com'+path);
   assert.equal(await r.text(),'');
  }
 }
 const proxyUrl='https://internal.example/lessons/?x=%26&x=2';
 assert.equal((await w.fetch(new Request(proxyUrl,{headers:{Host:'WWW.MyCyberTutor.com:443'}}),{})).headers.get('location'),'https://mycybertutor.com/lessons/?x=%26&x=2');
 const res=await w.fetch(new Request('https://mycybertutor.com/'),{});
 assert.equal(res.status,200);
 assert.equal(res.headers.has('location'),false);
});
