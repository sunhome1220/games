'use strict';
// 作戰參謀效能試算（PR 4-1b-0）：從一局的中途存檔開始，讓電腦試打 N 回合，量隱藏 iframe 與 Web Worker 兩種環境各要多久。只量速度，不改遊戲。
// 用法：node tools/staff_bench.js [--env iframe,worker] [--cpu 1] [--turns 2] [--reps 1]（預設約 1 分鐘）；結果與結論見 docs/data/intel.md「作戰參謀效能試算」。
// ★--cpu＝Chrome 的 CPU 降速倍數（4 約當中階手機，★推估），只對主執行緒（iframe）有效，Worker 不會變慢；手機的 Worker 時間要用 iframe 的倍率換算。
const L=require('./test/lib.js'),fs=require('fs'),path=require('path');
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
const CPU=arg('cpu','1').split(',').map(Number),TURNS=arg('turns','2').split(',').map(Number),REPS=+arg('reps','1');
const ROOT=path.join(__dirname,'..');
// 在試打環境（iframe 或 worker）裡執行：關掉重畫，套用存檔，跑 n 回合，停在同一方的階段開始
// FIX：只在本工具裡繞過現有遊戲的兩個問題（S.prep 存了地形格物件，存檔會失敗；ring2 傳入單位時把鄰格快取掛在單位上，移動後過期）。遊戲修好後這段沒有作用
const FIX=`{const r0=ring2;ring2=h=>r0(h.k?h:TER[K(h.c,h.r)]);}`;
const SIM=FIX+`
renderAll=()=>{};
const benchHash=()=>S.units.map(u=>u.id+u.type+u.hp+'@'+u.c+','+u.r).sort().join(';').split('').reduce((h,c)=>(h*31+c.charCodeAt(0))|0,0);
async function benchSim(json,intent,n){
  const t0=performance.now(),err=saveApply(JSON.parse(json));if(err)return {err};
  const t1=performance.now(),T0=S.turn,P0=S.phase;
  S.rec=true;S.video=true;S.ctrl={atk:'ai',def:'ai'};S.intent=intent;REC.quiet=true;REC.closed=false;FXQ.length=0;
  await new Promise(res=>{REC.resolve=res;
    saveAuto=()=>{if(S.turn>=T0+n&&S.phase===P0){S.ctrl[P0]='human';res();}};
    runAI(P0);});
  const t2=performance.now(),s=snap();
  const c0=performance.now();let x=0;for(let i=0;i<2e7;i++)x=(x*31+i)|0; // 固定工作量，用來看這個環境實際被降速幾倍
  const cal=performance.now()-c0+x*0;
  return {cal,load:t1-t0,sim:t2-t1,turn:S.turn,over:!!S.over,hash:benchHash(),as:s.as,ds:s.ds,ports:s.ports};
}`;
// Worker 沒有 DOM：用一個什麼都能接的假元素頂著；設定選項（#opt…）用真的 value 記著，saveApply 會填
const DOMSTUB=`
self.window=self;const loadErr=[];self.innerWidth=1400;self.innerHeight=900;self.devicePixelRatio=1;self.parent=self;self.top=self;
const EL={};
function mkEl(){const t=function(){};const st={value:'',hidden:true,innerHTML:'',textContent:'',checked:false,length:0,children:[],childNodes:[],style:{},dataset:{},options:[],width:0,height:0,offsetWidth:0,offsetHeight:0,scrollLeft:0,scrollTop:0,clientWidth:1400,clientHeight:900};
  return new Proxy(t,{get:(o,k)=>k in st?st[k]:k===Symbol.toPrimitive?()=>'':k===Symbol.iterator?function*(){}:k==='then'?undefined:k==='querySelectorAll'||k==='getElementsByTagName'||k==='getClientRects'?()=>[]
    :k==='contains'||k==='matches'||k==='hasAttribute'?()=>false:k==='getAttribute'?()=>null:k==='getBoundingClientRect'?()=>({left:0,top:0,width:0,height:0,right:0,bottom:0}):(st[k]=mkEl()),
    set:(o,k,v)=>{st[k]=v;return true;},apply:()=>mkEl(),construct:()=>mkEl()});}
const getEl=s=>EL[s]||(EL[s]=mkEl());
self.document={querySelector:s=>getEl(s),getElementById:s=>getEl('#'+s),querySelectorAll:()=>[],createElement:()=>mkEl(),createElementNS:()=>mkEl(),createTextNode:()=>mkEl(),addEventListener(){},removeEventListener(){},
  body:mkEl(),head:mkEl(),documentElement:mkEl(),hidden:false,styleSheets:[],readyState:'complete',cookie:'',title:'',visibilityState:'visible'};
document.body.classList={contains:()=>false,add(){},remove(){},toggle(){}};
const ls={};self.localStorage={getItem:k=>k in ls?ls[k]:null,setItem:(k,v)=>{ls[k]=String(v);},removeItem:k=>{delete ls[k];}};self.sessionStorage=self.localStorage;
self.requestAnimationFrame=()=>0;self.cancelAnimationFrame=()=>{};self.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});self.getComputedStyle=()=>mkEl();
self.MutationObserver=self.ResizeObserver=self.IntersectionObserver=class{observe(){}disconnect(){}};self.alert=()=>{};self.confirm=()=>false;self.Image=class{};self.speechSynthesis=undefined;self.history={replaceState(){}};
self.HTMLElement=self.Element=self.Node=self.SVGElement=class{};
`;
const html=fs.readFileSync(ROOT+'/index.html','utf8');
const FILES=[...html.matchAll(/<script[^>]*src="(js\/[^"]+)"/g)].map(m=>m[1]).filter(f=>!/gate\.js|i18n\/dict|view3d\/|audio\.js|sfxbake|gamepad|missions\//.test(f));
const med=a=>{const b=a.slice().sort((x,y)=>x-y);return b.length?b[Math.floor(b.length/2)]:0;};
(async()=>{
  const {s,url}=await L.serve(),b=await L.launch(),base=url.replace('index.html','');
  // 1. 跑一場固定種子的真實情報局，記下每個階段開始時的存檔（和之後的試打結果比對，確認試打＝真的打下去）
  let p=await L.open(b,url,'?debug=1',{zero:true,hide:true,seed:11,wait:300});
  const caps=await p.evaluate(async fix=>{(0,eval)(fix);const C={},H={};
    saveAuto=()=>{delete S.prep;const k=S.turn+S.phase;C[k]=JSON.stringify(saveObj());H[k]=S.units.map(u=>u.id+u.type+u.hp+'@'+u.c+','+u.r).sort().join(';').split('').reduce((h,c)=>(h*31+c.charCodeAt(0))|0,0);};
    const t=performance.now();await window.__score({optEra:'2026',optFx:'interest',optIntel:'fog'});return {C,H,ms:performance.now()-t};},FIX);
  await p.close();
  const keys=['1atk','1def','3atk','3def','6atk','6def'].filter(k=>caps.C[k]);
  console.log('整場推演 '+Math.round(caps.ms)+' ms；存檔 '+keys.map(k=>k+' '+Math.round(caps.C[k].length/1024)+' KB').join('、'));
  for(const cpu of CPU)for(const env of arg('env','iframe,worker').split(',')){
    p=await L.open(b,url,'?nohome=1',{fast:true,wait:800});
    const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:cpu});
    await p.evaluate(()=>{window.__long=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__long.push(e.duration))).observe({entryTypes:['longtask']});});
    const boot=await p.evaluate(async a=>{const t=performance.now();
      if(a.env==='iframe'){const f=document.createElement('iframe');f.style.display='none';f.src='?nohome=1&fast=1&nojank=1&ultra=1';await new Promise(r=>{f.onload=r;document.body.appendChild(f);});
        const sc=f.contentDocument.createElement('script');sc.textContent=a.SIM+';window.benchSim=benchSim;';f.contentDocument.body.appendChild(sc);window.__sim=(j,i,n)=>f.contentWindow.benchSim(j,i,n);return performance.now()-t;}
      const src='self.addEventListener("error",e=>postMessage({fatal:e.message+" @"+(e.filename||"").split("/").pop()+":"+e.lineno}));'+a.DOMSTUB+a.FILES.map(x=>(/core\/app\.js/.test(x)?'renderAll=()=>{};for(const k in DEFAULT_CFG)getEl("#"+k).value=DEFAULT_CFG[k];':'')+
          'try{importScripts('+JSON.stringify(a.base+x)+');}catch(e){loadErr.push('+JSON.stringify(x.split('?')[0])+'+"："+e.message);}').join('\n')+a.SIM+
        ';onmessage=async e=>{let r;try{r=await benchSim(...e.data);}catch(x){r={err:x.message+" "+String(x.stack).slice(0,400)};}postMessage({r});};postMessage({ready:1,loadErr});';
      window.__src=src;const w=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));let on;w.onmessage=e=>on(e.data);
      const m=await new Promise(r=>{on=r;});if(m.fatal)return m.fatal;window.__loadErr=m.loadErr;
      window.__sim=(j,i,n)=>new Promise(r=>{on=d=>r(d.fatal?{err:d.fatal}:d.r);w.postMessage([j,i,n]);});return performance.now()-t;},{env,SIM,DOMSTUB,FILES,base});
    if(typeof boot==='string'){console.log(env+' cpu×'+cpu+' 無法啟動：'+boot);await p.close();continue;}
    const le=await p.evaluate(()=>window.__loadErr||[]);if(le.length)console.log('  載入時略過的錯誤（介面用）：'+le.join('；'));
    const bootLong=await p.evaluate(()=>{const x=Math.max(0,...window.__long);window.__long.length=0;return x;});
    console.log('\n['+env+' cpu×'+cpu+'] 啟動 '+Math.round(boot)+' ms（主執行緒最長卡住 '+Math.round(bootLong)+' ms）');
    for(const n of TURNS){const row=[];
      for(const k of keys){const m=/(\d+)(\w+)/.exec(k),want=caps.H[(+m[1]+n)+m[2]];
        for(let i=0;i<REPS;i++){const r=await p.evaluate(a=>window.__sim(a[0],null,a[1]),[caps.C[k],n]);
          row.push(Object.assign({k,same:want===undefined?null:r.hash===want},r));}}
      await p.waitForTimeout(100);
      const lg=await p.evaluate(()=>{const x=Math.max(0,...window.__long);window.__long.length=0;return x;}),er=row.filter(r=>r.err);
      console.log('  '+n+' 回合：中位數 '+Math.round(med(row.map(r=>r.sim||0)))+' ms、最慢 '+Math.round(Math.max(...row.map(r=>r.sim||0)))+' ms、讀入 '+Math.round(med(row.map(r=>r.load||0)))+' ms、主執行緒最長卡住 '+Math.round(lg)+' ms、和實際打下去相同 '+row.filter(r=>r.same).length+'/'+row.filter(r=>r.same!=null).length+(er.length?'、錯誤 '+er.length+'：'+er[0].err:''));}
    if(env==='worker'&&cpu===1){
      // 整套研判：3 個方案 × 3 份推估戰局＝9 場（各 2 回合），用 1～3 個 Worker 分攤（含啟動時間）
      for(const w of [1,2,3]){const ms=await p.evaluate(async a=>{const t=performance.now(),jobs=[];for(let i=0;i<9;i++)jobs.push([a.j,{axis:['north','central',''][i%3]},2]);
          await Promise.all(Array.from({length:a.w},()=>new Promise(done=>{const k=new Worker(URL.createObjectURL(new Blob([window.__src],{type:'text/javascript'})));
            k.onmessage=()=>{const x=jobs.shift();if(x)k.postMessage(x);else{k.terminate();done();}};})));return performance.now()-t;},{j:caps.C['3atk'],w});
        console.log('  整套 9 場 × 2 回合，'+w+' 個 Worker：'+Math.round(ms)+' ms（含啟動）');}
      // 方案不同，結果有沒有差別；幾回合後才看得出來
      for(const [k,side,key,vals] of [['1atk','atk','axis',['north','central']],['3atk','atk','axis',['north','central']],['1def','def','line',['beach','depth','mobile']],['3def','def','line',['beach','depth','mobile']]])
        for(const n of [2,3,4]){const t=[];for(const v of vals){const r=await p.evaluate(a=>window.__sim(...a),[caps.C[k],{[key]:v},n]);t.push(r.err?v+' 錯誤 '+r.err:v+' 攻 '+r.as+'／守 '+r.ds+'／港 '+r.ports);}
          console.log('  '+k+' ＋'+n+' 回合：'+t.join('　'));}
    }
    if(p.errs.length)console.log('  頁面錯誤：'+p.errs.slice(0,3).join(' | '));
    await p.close();}
  await b.close();s.close();
})().catch(e=>{console.error(e);process.exit(1);});
