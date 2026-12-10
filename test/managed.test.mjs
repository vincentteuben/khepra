import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {webcrypto} from "node:crypto";
import {Script} from "node:vm";
const read=p=>readFileSync(p,"utf8");
const manifest={...JSON.parse(read("payload/manifest.json")),key:"raith-v1"};
const bytes=new Uint8Array(gunzipSync(Buffer.from(read("payload/raith-crown.gzip.b64").trim(),"base64")));
const stage0=new Uint8Array(JSON.parse(read("demo/raith-network.html").match(/const stage0 = new Uint8Array\((\[[\d,\s]+\])\)/)[1]));
const html=read("demo/raith-managed.html");
const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
assert.doesNotMatch(source,/\bfetch\(|\batob\(|new Uint8Array\(\[|readwrite|createObjectStore/);
async function run({missingStage=false,missingRaith=false,badStage=false,badRaith=false}={}){
 const calls=[],nodes={},draws=[];
 const records={"KHEPRA_BOOT":{modules:{"stage0-v1":{bytes:badStage?new Uint8Array(stage0.length):stage0},"raith-v1":{manifest,bytes:badRaith?new Uint8Array(bytes.length):bytes}}}};
 if(missingStage)delete records.KHEPRA_BOOT;
 if(missingRaith&&records.KHEPRA_BOOT)delete records.KHEPRA_BOOT.modules["raith-v1"];
 const indexedDB={open(name){
  const req={};queueMicrotask(()=>{
   if(!records[name]){req.transaction={abort(){calls.push("abort-create:"+name);req.onerror()}};req.onupgradeneeded();return}
   req.result={close(){calls.push("close:"+name)},transaction(store,mode){
    assert.equal(mode,"readonly");calls.push(name+"/"+store);
    const tx={objectStore(s){assert.equal(s,store);return {get(key){const get={};queueMicrotask(()=>{get.result=records[name][store][key];get.onsuccess();tx.oncomplete()});return get}}}};return tx
   }};req.onsuccess()
  });return req
 }};
 const document={getElementById(id){return nodes[id]??=( {style:{},textContent:"",getContext(){return {createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(img){draws.push(img.data)}}}} )}};
 const script=new Script(source);
 script.runInNewContext({document,indexedDB,WebAssembly,Uint8Array,ArrayBuffer,Blob,crypto:webcrypto,performance,requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{},console});
 for(let i=0;i<200&&!/FAIL \||REAL KEHMRA FIRST FRAME/.test(nodes.status.textContent);i++)await new Promise(r=>setTimeout(r,5));
 return {calls,nodes,draws}
}
const ok=await run();
assert.match(ok.nodes.status.textContent,/PASS \| KHEPRA STAGE 0/);
assert.match(ok.nodes.status.textContent,/REAL KEHMRA FIRST FRAME/);
assert.equal(ok.nodes.magic.textContent,"0x1337");
assert.equal(ok.nodes.boot.hidden,true);assert.equal(ok.nodes.diagnostics.open,false);assert.equal(ok.nodes.screen.style.display,"block");assert.match(ok.nodes.state.textContent,/GPU ACTIVE · \d+ ms/);
assert.ok(html.indexOf('<canvas id="screen"')<html.indexOf('<div id="bar"'));assert.equal(ok.draws.length,1);
assert.ok(ok.draws[0].some((x,i)=>i%4!==3&&x!==ok.draws[0][0]));
assert.deepEqual(ok.calls,["KHEPRA_BOOT/modules","close:KHEPRA_BOOT","KHEPRA_BOOT/modules","close:KHEPRA_BOOT"]);
for(const options of [{missingStage:true},{missingRaith:true},{badStage:true},{badRaith:true}]){
 const r=await run(options);assert.match(r.nodes.status.textContent,/FAIL \|/);assert.equal(r.draws.length,0);assert.equal(r.nodes.boot.hidden,false);assert.equal(r.nodes.diagnostics.open,true);assert.equal(r.nodes.screen.style.display,"none");
 if(options.missingStage||options.badStage)assert.ok(r.calls.filter(x=>x==="KHEPRA_BOOT/modules").length<=1);
 if(options.missingStage)assert.ok(r.calls.includes("abort-create:KHEPRA_BOOT"));
 if(options.missingRaith)assert.match(r.nodes.status.textContent,/Module not installed: raith-v1/);
}
console.log("PASS | managed read-only boot, actual WASM crown, missing/corrupt records, no writes");

for(const name of ["raith-managed","raith-install-inline","raith-install-file","raith-install-network"]){
 const html=read("demo/"+name+".html");
 assert.equal(html,read("dist/"+name+".html"));
 new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]);
}
const data=new Map([["stage0-v1",{bytes:stage0}]]);
let writes=0,opens=0;
const mock={open(name){
 assert.equal(name,"KHEPRA_BOOT");opens++;
 const req={};queueMicrotask(()=>{
  req.result={close(){},transaction(store,mode){
   assert.equal(store,"modules");
   let aborted=false;
   const tx={abort(){aborted=true;tx.onabort()},objectStore(){return {
    get(k){const r={};queueMicrotask(()=>{r.result=data.get(k);r.onsuccess();if(mode==="readonly"||data.has(k)&&!aborted)tx.oncomplete()});return r},
    getAllKeys(){const r={};queueMicrotask(()=>{r.result=[...data.keys()];r.onsuccess();tx.oncomplete()});return r},
    add(v,k){assert.equal(mode,"readwrite");const r={};queueMicrotask(()=>{assert.ok(!data.has(k));data.set(k,v);writes++;r.onsuccess();tx.oncomplete()});return r}
   }}};
   return tx
  }};req.onsuccess()
 });return req
}};
const ctx={indexedDB:mock,WebAssembly,Uint8Array,ArrayBuffer,Blob,crypto:webcrypto};
const api=new Script(read("storage/write-core.js")+read("storage/install.js")+"\ncreateKhepraInstaller(indexedDB,crypto.subtle)").runInNewContext(ctx);
const check=new Script(read("storage/raith-abi.js")+"\ncheckRaith").runInNewContext(ctx);
await assert.rejects(api.install(manifest,new Uint8Array(bytes.length),check),/integrity/);
assert.equal(writes,0);assert.equal(opens,0);
assert.equal(await api.install(manifest,bytes,check),"installed");
assert.equal(writes,1);
assert.deepEqual([...await api.list()],["stage0-v1","raith-v1"]);
assert.equal(await api.install(manifest,bytes,check),"already installed");assert.equal(writes,1);
const fresh=new Script(read("storage/read.js")+"\ncreateKhepraStore(indexedDB,crypto.subtle)").runInNewContext(ctx);
assert.equal(await fresh.exists("raith-v1"),true);
assert.equal((await fresh.load("raith-v1",manifest)).bytes.length,manifest.bytes);
assert.equal((await fresh.read("stage0-v1")).bytes.length,69);
assert.equal(writes,1);
const other={...manifest,kind:"different"};
await assert.rejects(api.install(other,bytes,check),/Stored manifest mismatch/);
assert.equal(writes,1);
console.log("PASS | verified explicit install, readback, idempotency, fresh read-only context and unchanged stage 0");
