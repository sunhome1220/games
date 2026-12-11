'use strict';
/* ---------- 配樂與音效（2026-12-10）----------
   全部用 Web Audio 即時合成，不需要音檔、沒有版權問題；隨機只用 NR()（不吃戰局種子）。
   可替換音檔：在 SND_FILES 填檔名，例如 SND_FILES.boom='sfx/boom.mp3'，有設定就改播音檔（載入失敗時退回合成）。
   可用的名稱：launch_bm、launch_cm、launch_asm、boom、boom_sea、intercept、jet、sonar、heli、turn、win、lose、music（整首循環配樂）。
   瀏覽器規定要使用者先點一下才能出聲：第一次點擊或按鍵後才啟動。設定（全開／只有音效／靜音）記在這台裝置。 */
const SND_FILES={};
const SND={ctx:null,out:null,mus:null,fx:null,rev:null,noise:{},mode:'all',vol:{mus:.16,fx:.42},last:{},voices:0,beat:0,next:0,timer:null,level:0,files:{}};
try{const m=localStorage.getItem('tsl-snd');if(m==='all'||m==='sfx'||m==='off')SND.mode=m;}catch(e){}
const sndFxOn=()=>!!SND.ctx&&SND.mode!=='off'&&!(typeof FXOFF!=='undefined'&&FXOFF)&&!(typeof S!=='undefined'&&S&&S.rec)&&!(typeof REC!=='undefined'&&REC.quiet)&&!document.hidden;
const sndMusOn=()=>!!SND.ctx&&SND.mode==='all';
// 噪音三種顏色：白（嘶聲）、粉紅（較自然的風聲、水聲）、棕（低沉的轟鳴）——爆炸與推進聲主要用棕、粉紅，避免白噪音的「電子遊戲機」感
function sMakeNoise(c,kind){const n=c.sampleRate*3,b=c.createBuffer(2,n,c.sampleRate);
  for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let l=0,b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
    for(let i=0;i<n;i++){const w=NR()*2-1;
      if(kind==='b'){l=(l+.02*w)/1.02;d[i]=l*3.5;}
      else if(kind==='p'){b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.969*b2+w*.153852;b3=.8665*b3+w*.3104856;b4=.55*b4+w*.5329522;b5=-.7616*b5-w*.016898;d[i]=(b0+b1+b2+b3+b4+b5+b6+w*.5362)*.11;b6=w*.115926;}
      else d[i]=w;}}
  return b;}
// 戶外空間的殘響：衰減的噪音當脈衝響應（約 2.6 秒），爆炸會有回音拖尾
function sMakeIR(c){const n=Math.floor(c.sampleRate*2.6),b=c.createBuffer(2,n,c.sampleRate);
  for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let lp=0;for(let i=0;i<n;i++){const t=i/n;lp=lp*.6+(NR()*2-1)*.4;d[i]=lp*Math.pow(1-t,3.2)*(i<c.sampleRate*.012?.3:1);}}
  return b;}
function sndInit(){
  if(SND.ctx)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  try{SND.ctx=new AC();}catch(e){return;}
  const c=SND.ctx;SND.out=c.createDynamicsCompressor();SND.out.threshold.value=-14;SND.out.ratio.value=4;SND.out.connect(c.destination);
  SND.duck=c.createGain();SND.duck.connect(SND.out);SND.mus=c.createGain();SND.mus.gain.value=SND.vol.mus;SND.mus.connect(SND.duck);
  SND.fx=c.createGain();SND.fx.gain.value=SND.vol.fx;SND.fx.connect(SND.out);
  SND.rev=c.createConvolver();SND.rev.buffer=sMakeIR(c);const rg=c.createGain();rg.gain.value=.55;SND.rev.connect(rg);rg.connect(SND.fx);
  SND.noise={w:sMakeNoise(c,'w'),p:sMakeNoise(c,'p'),b:sMakeNoise(c,'b')};SND.rotor=sMakeRotor(c);if(typeof sfxBakeStart==='function')sfxBakeStart();
  SND.shaper=c.createWaveShaper();{const k=new Float32Array(1024);for(let i=0;i<1024;i++){const x=i/512-1;k[i]=Math.tanh(x*2.2);}SND.shaper.curve=k;}
  for(const [k,u] of Object.entries(SND_FILES)){const a=new Audio(u);a.preload='auto';a.addEventListener('canplaythrough',()=>{SND.files[k]=a;},{once:true});}
  sndMusic();
}
['pointerdown','keydown'].forEach(ev=>addEventListener(ev,()=>{sndInit();if(SND.ctx&&SND.ctx.state==='suspended')SND.ctx.resume();},{capture:true}));
// ---- 合成用的小零件 ----
// 每個聲音的輸出：左右定位（pan）、遠近（far：0 近～1 遠，越遠越悶越小）、殘響比例（wet）
let SP={pan:0,far:0};
function sOut(bus,wet){
  const c=SND.ctx;if(bus&&bus!==SND.fx)return bus;
  const g=c.createGain(),lp=c.createBiquadFilter(),pn=c.createStereoPanner?c.createStereoPanner():null;
  lp.type='lowpass';lp.frequency.value=18000*Math.pow(.06,SP.far);g.gain.value=1-.55*SP.far;
  g.connect(lp);let last=lp;if(pn){pn.pan.value=SP.pan;lp.connect(pn);last=pn;}
  last.connect(SND.fx);const sw=c.createGain();sw.gain.value=(wet==null?.35:wet)*(1+SP.far);last.connect(sw);sw.connect(SND.rev);
  setTimeout(()=>{try{g.disconnect();}catch(e){}},6000);return g;}
function sEnv(g,t,a,peak,dec){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,peak),t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+dec);}
function sNoise(t,dur,{type='lowpass',f0=800,f1=f0,q=1,peak=.5,a=.01,bus,col='w',drive=false,wet}={}){
  const c=SND.ctx,src=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain();src.buffer=SND.noise[col]||SND.noise.w;src.loop=true;
  fl.type=type;fl.Q.value=q;fl.frequency.setValueAtTime(f0,t);fl.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  sEnv(g,t,a,peak,dur);src.connect(fl);let n=fl;if(drive&&SND.shaper){const d=c.createWaveShaper();d.curve=SND.shaper.curve;fl.connect(d);n=d;}
  n.connect(g);g.connect(sOut(bus,wet));src.start(t,NR()*2);src.stop(t+a+dur+.05);
}
function sTone(t,dur,{type='sine',f0=440,f1=f0,peak=.3,a=.01,bus,det=0,wet}={}){
  const c=SND.ctx,o=c.createOscillator(),g=c.createGain();o.type=type;o.detune.value=det;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  sEnv(g,t,a,peak,dur);o.connect(g);g.connect(sOut(bus,wet));o.start(t);o.stop(t+a+dur+.05);
}
// 碎裂劈啪聲：一連串極短的高頻爆點，密度隨時間衰減（爆炸、火箭尾焰的顆粒感）
function sCrackle(t,dur,n,peak){for(let i=0;i<n;i++){const u=Math.pow(NR(),1.8),tt=t+u*dur;sNoise(tt,.008+NR()*.02,{type:'highpass',f0:1500+NR()*3500,col:'w',peak:peak*(1-u*.7)*(.4+NR()*.6),a:.001,wet:.5});}}
const sV=()=>.88+NR()*.24; // 每次略有不同：音高與長短的隨機微調（動畫用亂數，不吃戰局種子）
function sGate(k,gap){const n=performance.now();if(SND.voices>14||(SND.last[k]&&n-SND.last[k]<gap))return false;SND.last[k]=n;SND.voices++;setTimeout(()=>{SND.voices=Math.max(0,SND.voices-1);},900);return true;}
function sFile(k){const a=SND.files[k];if(!a)return false;try{const b=a.cloneNode();b.volume=Math.min(1,SND.vol.fx*2.5*(1-.5*SP.far));b.play();}catch(e){return false;}return true;}
// ---- 呼嘯而過（2026-12-11）：飛機、直升機沿動畫路徑移動——都卜勒變調（播放速度與濾波頻率隨徑向速度變化）、左右聲道由起點移到終點、最接近時最響、遠處較悶 ----
// 旋翼聲緩衝區：2 秒內主旋翼 42 次拍擊（4 片槳葉×約 5.2 轉／秒★推估）＋尾旋翼 5 倍頻的細碎嗡聲；長度剛好是拍擊週期的整數倍，循環播放不會接縫
function sMakeRotor(c){const sr=c.sampleRate,n=sr*2,b=c.createBuffer(1,n,sr),d=b.getChannelData(0),per=n/42,tp=n/210;let lp=0;
  for(let i=0;i<n;i++){const u=(i%per)/sr,v=(i%tp)/sr,k=Math.floor(i/per);lp=lp*.55+(NR()*2-1)*.45;
    d[i]=lp*Math.exp(-u/.009)*(.85+.15*Math.sin(k*1.7))+Math.sin(2*Math.PI*85*u)*Math.exp(-u/.022)*.55+lp*Math.exp(-v/.002)*.12;}
  return b;}
function sPanOf(cr){sPos(cr);return {pan:SP.pan,far:SP.far};}
function sFlyP(f){if(f&&f.p0)return [f.p0,f.p1];const a=Math.max(-.9,SP.pan-.6),b=Math.min(.9,SP.pan+.6);return [{pan:a,far:SP.far},{pan:b,far:SP.far}];}
function sFly(t,dur,f){
  const c=SND.ctx,n=96,far=(f.p0.far+f.p1.far)/2,rate=new Float32Array(n),gain=new Float32Array(n),pan=new Float32Array(n),cut=new Float32Array(n);
  for(let i=0;i<n;i++){const u=i/(n-1),x=u*2-1,dd=Math.sqrt(x*x+f.h*f.h);rate[i]=1/(1+f.m*x/dd);
    gain[i]=Math.max(.0001,f.h*f.h/(dd*dd)*Math.min(1,(1-Math.abs(x))*10)*(1-.55*far));pan[i]=f.p0.pan+(f.p1.pan-f.p0.pan)*u;cut[i]=(2500+13500*f.h/dd)*Math.pow(.1,far);}
  const g=c.createGain(),lp=c.createBiquadFilter(),pn=c.createStereoPanner?c.createStereoPanner():null;
  lp.type='lowpass';lp.frequency.setValueCurveAtTime(cut,t,dur);g.gain.value=0;g.gain.setValueCurveAtTime(gain,t,dur);
  g.connect(lp);let last=lp;if(pn){pn.pan.setValueCurveAtTime(pan,t,dur);lp.connect(pn);last=pn;}
  last.connect(SND.fx);const sw=c.createGain();sw.gain.value=f.wet*(1+far);last.connect(sw);sw.connect(SND.rev);
  f.layers.forEach(L=>{const s=c.createBufferSource(),fl=c.createBiquadFilter(),lg=c.createGain();s.buffer=L.buf;s.loop=true;
    s.playbackRate.setValueCurveAtTime(rate,t,dur);fl.type=L.type||'bandpass';fl.Q.value=L.q||.7;fl.frequency.setValueCurveAtTime(rate.map(r=>r*L.f),t,dur);
    lg.gain.value=L.peak;s.connect(fl);fl.connect(lg);lg.connect(g);s.start(t,NR()*Math.max(0,L.buf.duration-.2));s.stop(t+dur+.05);});
  setTimeout(()=>{try{g.disconnect();}catch(e){}},(dur+3)*1000);
}
// 大爆炸時把配樂暫時壓低（ducking），約 1.5 秒恢復
function sndDuck(k){const g=SND.duck&&SND.duck.gain;if(!g)return;const t=SND.ctx.currentTime;g.cancelScheduledValues(t);g.setValueAtTime(Math.min(g.value,1),t);g.linearRampToValueAtTime(k,t+.04);g.setTargetAtTime(1,t+.3,.5);}
// ---- 音效 ----
const SFX={
  launch_bm(t){const v=sV();sNoise(t,.12,{type:'lowpass',f0:2500,f1:400,col:'p',peak:.5,a:.002}); // 點火爆聲
    sNoise(t+.03,2.2*v,{f0:160,f1:1300,q:.6,col:'b',peak:.75,a:.12,drive:true});sNoise(t+.05,1.8*v,{type:'bandpass',f0:900,f1:2400,q:.5,col:'p',peak:.18,a:.2});
    sTone(t,1.6,{f0:48*v,f1:32,peak:.3,a:.06});sCrackle(t+.05,1.6,26,.12);}, // 彈道飛彈：點火＋低沉推進轟鳴＋尾焰劈啪
  launch_cm(t){const v=sV();sNoise(t,.08,{f0:3000,f1:600,col:'p',peak:.3,a:.002});sNoise(t+.02,1.3*v,{type:'bandpass',f0:420,f1:1800,q:.8,col:'p',peak:.42,a:.08,drive:true});
    sNoise(t+.3,1.4,{type:'bandpass',f0:1600,f1:700,q:2,col:'w',peak:.07,a:.3});}, // 巡弋飛彈：助推器點火後轉為渦扇嘶聲
  launch_asm(t){const v=sV();sNoise(t,.06,{f0:4000,f1:900,col:'w',peak:.28,a:.001});sNoise(t+.01,.9*v,{type:'bandpass',f0:700,f1:2600,q:.9,col:'p',peak:.4,a:.03,drive:true});
    sTone(t,.18,{f0:120,f1:55,peak:.18,a:.003});sCrackle(t+.02,.5,8,.08);}, // 反艦飛彈：冷發射爆聲＋火箭嘶吼
  arty(t){const v=sV();sNoise(t,.5*v,{f0:900,f1:90,col:'b',peak:.6,a:.003,drive:true});sNoise(t,.06,{type:'highpass',f0:2000,col:'w',peak:.18,a:.001});sTone(t,.35,{f0:75*v,f1:38,peak:.35,a:.003});}, // 砲擊：悶響＋砲口劈聲
  boom(t,big){const k=(big?1.4:1)*sV();
    sTone(t,.7*k,{f0:62,f1:24,peak:.6,a:.003});                                                     // 低頻衝擊
    sNoise(t,.12,{type:'highpass',f0:1800,f1:900,col:'w',peak:.3,a:.001});                           // 衝擊波的劈聲
    sNoise(t+.005,1.8*k,{f0:1600,f1:70,q:.5,col:'b',peak:.9,a:.004,drive:true,wet:.5});              // 主體轟鳴（失真增加顆粒）
    sCrackle(t+.06,1.4*k,big?40:24,.14);sNoise(t+.25,2.6*k,{f0:260,f1:60,col:'b',peak:.22,a:.25,wet:.8});}, // 碎裂劈啪＋遠處滾雷般的尾巴
  boom_sea(t){SFX.boom(t,false);sNoise(t+.12,1.8,{type:'bandpass',f0:1400,f1:420,q:.5,col:'p',peak:.32,a:.12,wet:.4});sNoise(t+.5,1.6,{type:'highpass',f0:2500,f1:1200,col:'p',peak:.07,a:.3});}, // 海面：多一層水柱落下的嘩啦聲
  splash(t){sNoise(t,1.2*sV(),{type:'bandpass',f0:1200,f1:380,q:.5,col:'p',peak:.25,a:.06,wet:.4});},  // 未命中落海
  intercept(t){const v=sV();sNoise(t,.09,{type:'highpass',f0:2200,f1:1400,col:'w',peak:.35,a:.001});sNoise(t+.01,.9*v,{f0:900,f1:120,col:'b',peak:.35,a:.004,wet:.8});sCrackle(t+.03,.6,10,.07);}, // 空中攔截：高空爆炸，較遠、較散
  jet(t,f){const d=f&&f.dur||2.8,P=sFlyP(f),N=SND.noise;               // 戰機呼嘯而過：噴流轟鳴＋低頻引擎＋渦輪高頻嘯音，整段隨都卜勒變調
    sFly(t,d,{p0:P[0],p1:P[1],m:.24,h:.28,wet:.3,layers:[{buf:N.p,f:950,q:.45,peak:.9},{buf:N.b,type:'lowpass',f:240,peak:1.1},{buf:N.w,f:4300,q:9,peak:.55},{buf:N.w,f:8600,q:6,peak:.12}]});},
  heli(t,f){const d=f&&f.dur||3.4,P=sFlyP(f);                          // 直升機飛過：主旋翼拍擊（約 21 次／秒）＋尾旋翼嗡聲＋渦輪軸引擎嘯音
    sFly(t,d,{p0:P[0],p1:P[1],m:.06,h:.4,wet:.25,layers:[{buf:SND.rotor,type:'lowpass',f:3200,q:.5,peak:1.2},{buf:SND.noise.w,f:5600,q:14,peak:.1}]});},
  whoosh(t,f){const d=f&&f.dur||1,P=sFlyP(f),N=SND.noise;          // 來襲飛彈掠過：命中前約 1 秒的呼嘯聲（都卜勒）
    sFly(t,d,{p0:P[0],p1:P[1],m:.32,h:.22,wet:.2,layers:[{buf:N.p,f:1700,q:.7,peak:.9},{buf:N.w,f:5200,q:3,peak:.3}]});},
  sonar(t){const v=sV();sTone(t,1.8,{f0:1180*v,f1:1150*v,peak:.2,a:.004,wet:.9});sTone(t,1.4,{f0:2360*v,f1:2300*v,peak:.03,a:.004,wet:.9});sTone(t+.6,1.2,{f0:1180*v,f1:1150*v,peak:.05,a:.01,wet:1});}, // 主動聲納：帶水中殘響的「乒」聲與回波
  turn(t){[[523.3,.07],[1444,.02],[2826,.008]].forEach(([f,p])=>sTone(t,1.1,{f0:f,peak:p,a:.004,wet:.3}));[[784,.05],[2164,.015]].forEach(([f,p])=>sTone(t+.14,1.2,{f0:f,peak:p,a:.004,wet:.3}));}, // 柔和的鐘聲（非整數泛音）
  win(t){[[62,0,.5],[66,.5,.5],[69,1,.5],[74,1.5,2.5]].forEach(([n,d,l])=>{ORCH.trumpet(n,t+d,l,1.2);ORCH.horn(n-12,t+d,l,1);});[62,66,69].forEach(n=>ORCH.strings(n,t+1.5,2.5,1.2));ORCH.timp(50,t+1.5,1);ORCH.cym(t,1.5);}, // 勝利：D 大調銅管號角
  lose(t){[57,55,53,50].forEach((n,k)=>ORCH.lowstr(n-12,t+k*.9,1,1));[62,65,69].forEach(n=>ORCH.strings(n,t+3.6,3,.9));ORCH.horn(62,t+3.6,3,.8);ORCH.timp(38,t,1);}, // 失敗：低音弦樂下行，停在 D 小調
};
// 依地圖位置定位：畫面左右＝左右聲道；在畫面外越遠越悶、越小（2D 地圖才算，3D 或算不出來時置中）
function sPos(cr){
  SP={pan:0,far:0};if(!cr)return;
  try{if(typeof v3On==='function'&&v3On())return;const m=document.getElementById('map'),w=document.querySelector('.mapwrap');if(!m||!w||!m.getScreenCTM)return;
    const p=fxPos(cr),pt=m.createSVGPoint();pt.x=p[0];pt.y=p[1];const s=pt.matrixTransform(m.getScreenCTM()),r=w.getBoundingClientRect();if(!r.width)return;
    const nx=(s.x-r.left)/r.width,ny=(s.y-r.top)/r.height;SP.pan=Math.max(-.85,Math.min(.85,(nx*2-1)*.85));
    const out=Math.max(0,Math.abs(nx-.5)-.5,Math.abs(ny-.5)-.5);SP.far=Math.min(1,out*1.6);}catch(e){SP={pan:0,far:0};}
}
const SFX_FAR_DLY={boom:1,boom_sea:1,arty:1,splash:1,intercept:1}; // 命中類：畫面外越遠，聲音晚到越多（最多約 0.6 秒，聲速的示意）
function sfx(name,delayMs,arg,cr){
  if(!sndFxOn()||!SFX[name])return;if(!sGate(name,name==='boom'||name==='boom_sea'?90:60))return;
  const go=()=>{if(!sndFxOn())return;if(arg&&arg.fly){arg.p0=sPanOf(arg.a);arg.p1=sPanOf(arg.b||arg.a);if(Math.abs(arg.p1.pan-arg.p0.pan)<.5){const m=(arg.p0.pan+arg.p1.pan)/2;arg.p0.pan=Math.max(-.9,m-.5);arg.p1.pan=Math.min(.9,m+.5);}}sPos(cr);const t=SND.ctx.currentTime+.01+(SFX_FAR_DLY[name]?SP.far*.6:0);if(!sFile(name)&&!(typeof sfxBaked==='function'&&sfxBaked(name,t,arg)))SFX[name](t,arg);SP={pan:0,far:0};};
  if(delayMs>0)setTimeout(go,delayMs);else go();
}
// ---- 動畫對應的音效：在 runFx 開始時呼叫；發射聲在發射點、命中聲在目標點，依飛行時間延後 ----
function sfxFx(o){
  if(!sndFxOn()||!o)return;const k=typeof fxK==='function'?fxK():1,arr=()=>{try{return fxArrive(o)*k;}catch(e){return 800*k;}};
  const src=o.from||null,dst=o.to||o.at||null;
  const fly=(a,b,lo,hi)=>({fly:1,a,b,dur:Math.max(lo,Math.min(hi,arr()/1000))}),end=(hit,sea,ad)=>{const d=arr();if(o.t==='msl'||o.t==='salvo'||o.t==='tfa'||(o.t==='air'&&o.k!=='bomb'))sfx('whoosh',Math.max(0,d-850),{fly:1,a:src||dst,b:dst,dur:1.1},dst);if(ad==='int'&&!hit)sfx('intercept',d,null,dst);else if(hit)sfx(sea?'boom_sea':'boom',d,null,dst);else if(sea)sfx('splash',d,null,dst);else sfx('arty',d,null,dst);};
  switch(o.t){
    case 'air':if(o.k==='bomb')sfx('jet',0,fly(src,dst,2.2,4.5),src||dst);else sfx(o.k==='bm'||o.k==='hs'?'launch_bm':'launch_cm',0,null,src||dst);end(o.hit,o.tsea,o.ad);break;
    case 'salvo':sfx('launch_asm',0,null,src);end(o.hits>0,true,o.I>0&&!o.hits?'int':null);break;
    case 'msl':case 'tfa':sfx('launch_asm',0,null,src);end(o.hit,o.tsea||o.sea,o.ad);break;
    case 'hmr':sfx('launch_bm',0,null,src);end(o.hit,false);break;
    case 'atk':sfx('arty',0,null,src);end(o.hit,o.tsea,null);break;
    case 'sub':sfx('sonar',0,null,src);end(o.hit,true,null);break;
    case 'cva':case 'capx':sfx('jet',0,fly(src,dst,2.2,4.5),src);if(o.t==='cva')end(o.hit,true,o.ad);else sfx('intercept',arr(),null,dst);break;
    case 'drop':sfx('jet',0,fly(src||dst,dst,2.4,4.5),dst);break;
    case 'helo':sfx('heli',0,fly(src||dst,dst,2.8,5.5),dst);break;
    case 'dead':sfx('boom',0,true,o.at);break;
  }
}
// ---- 配樂（合成管弦樂，2026-12-10）：D 小調、每 8 小節一句；依戰況分三段（0＝開場與待命、1＝交戰、2＝登陸或最後兩回合）----
//  樂器全部用振盪器合成：弦樂群（5 組微走音鋸齒波＋顫音＋慢起音）、低音弦樂跳弓、法國號／小號（濾波包絡）、定音鼓、軍鼓、鈸、合唱（共振峰）；配樂專用音樂廳殘響
const MUS={bpm:76,
  prog:[[50,[62,65,69]],[46,[62,65,70]],[43,[62,67,70]],[45,[61,64,69]],[50,[62,65,69]],[48,[60,64,67]],[46,[62,65,70]],[45,[61,64,69]]], // Dm B♭ Gm A Dm C B♭ A（低音、和弦）
  mel:[[74,2],[77,1],[81,1],[79,3],[77,1],[76,2],[74,2],[77,1],[76,1],[74,2],[72,2],[70,2],[69,4],[0,4],[74,2],[77,1],[81,1],[82,2],[81,2],[79,2],[77,1],[76,1],[74,4],[73,4]]}; // 主題（MIDI 音高、拍數；0＝休止）
const mtof=n=>440*2**((n-69)/12);
function musLevel(){if(typeof S==='undefined'||!S||!S.started)return 0;if(S.over)return 0;
  const landed=S.units&&S.units.some(u=>u.side==='atk'&&!u.ship&&hexOf(u)&&(hexOf(u).isl==='TW'||hexOf(u).isl==='PH'));return landed||S.turn>=S.T-1?2:1;}
function mBus(){if(SND.cueOn)return cueBus();if(SND.mbus)return SND.mbus;const c=SND.ctx,g=c.createGain(),rv=c.createConvolver(),rg=c.createGain();rv.buffer=SND.rev?SND.rev.buffer:sMakeIR(c);rg.gain.value=.7;
  g.connect(SND.mus);g.connect(rv);rv.connect(rg);rg.connect(SND.mus);SND.mbus=g;return g;}
function mOsc(t,dur,f,{type='sawtooth',peak=.05,a=.3,r=.4,det=0,vib=0,cut=2000,cut2=null,q=.7,dest}={}){
  const c=SND.ctx,o=c.createOscillator(),fl=c.createBiquadFilter(),g=c.createGain();o.type=type;o.frequency.value=f;o.detune.value=det;
  if(vib){const l=c.createOscillator(),lg=c.createGain();l.frequency.value=5+NR();lg.gain.setValueAtTime(0,t);lg.gain.linearRampToValueAtTime(vib,t+Math.min(dur,.6));l.connect(lg);lg.connect(o.detune);l.start(t);l.stop(t+dur+r+.1);}
  fl.type='lowpass';fl.Q.value=q;fl.frequency.setValueAtTime(cut2?cut*.3:cut,t);if(cut2){fl.frequency.linearRampToValueAtTime(cut2,t+Math.min(a*1.5,dur));fl.frequency.linearRampToValueAtTime(cut,t+dur);}
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(peak,t+a);g.gain.setValueAtTime(peak,t+Math.max(a,dur));g.gain.linearRampToValueAtTime(0,t+Math.max(a,dur)+r);
  o.connect(fl);fl.connect(g);g.connect(dest||mBus());o.start(t);o.stop(t+Math.max(a,dur)+r+.1);}
const ORCH={
  strings(n,t,dur,v=1){for(let i=0;i<5;i++)mOsc(t,dur,mtof(n),{peak:.018*v,a:.45,r:.9,det:(i-2)*7+(NR()-.5)*4,vib:9,cut:2400});},          // 弦樂群
  lowstr(n,t,dur,v=1){for(let i=0;i<3;i++)mOsc(t,dur,mtof(n),{peak:.03*v,a:.35,r:.8,det:(i-1)*8,vib:6,cut:900});},                          // 大提琴＋低音提琴長音
  spic(n,t,v=1){for(let i=0;i<2;i++)mOsc(t,.11,mtof(n),{peak:.05*v,a:.012,r:.12,det:(i-.5)*10,cut:1400,cut2:2600});},                      // 跳弓（短促）
  horn(n,t,dur,v=1){for(let i=0;i<3;i++)mOsc(t,dur,mtof(n),{peak:.03*v,a:.12,r:.5,det:(i-1)*5,vib:4,cut:900,cut2:2200,q:1.2});},          // 法國號（溫暖）
  trumpet(n,t,dur,v=1){for(let i=0;i<2;i++)mOsc(t,dur,mtof(n),{peak:.03*v,a:.05,r:.3,det:(i-.5)*6,vib:5,cut:1800,cut2:4200,q:1.4});},     // 小號（明亮）
  stab(ch,t,v=1){ch.forEach(n=>{for(let i=0;i<2;i++)mOsc(t,.22,mtof(n),{peak:.03*v,a:.01,r:.25,det:(i-.5)*8,cut:1200,cut2:3500,q:1.3});});}, // 銅管重音
  timp(n,t,v=1){const c=SND.ctx,o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(mtof(n)*1.04,t);o.frequency.exponentialRampToValueAtTime(mtof(n),t+.08);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.32*v,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+1.6);o.connect(g);g.connect(mBus());o.start(t);o.stop(t+1.7);
    sNoise(t,.25,{f0:400,f1:120,col:'b',peak:.12*v,a:.003,bus:mBus()});},                                                                  // 定音鼓
  snare(t,v=1){sNoise(t,.12,{type:'bandpass',f0:1900,f1:1500,q:.8,col:'w',peak:.07*v,a:.002,bus:mBus()});},                               // 軍鼓
  cym(t,dur){sNoise(t,dur,{type:'highpass',f0:4500,f1:7000,col:'w',peak:.05,a:dur*.9,bus:mBus()});},                                       // 鈸聲漸強
  choir(n,t,dur,v=1){const c=SND.ctx,o=c.createOscillator(),g=c.createGain(),o2=c.createOscillator();o.type='sawtooth';o2.type='sawtooth';o.frequency.value=mtof(n);o2.frequency.value=mtof(n);o2.detune.value=9;
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.05*v,t+.8);g.gain.setValueAtTime(.05*v,t+dur);g.gain.linearRampToValueAtTime(0,t+dur+1);
    const mix=c.createGain();mix.gain.value=1;[[800,6],[1150,7],[2900,9]].forEach(([f,q],i)=>{const b=c.createBiquadFilter();b.type='bandpass';b.frequency.value=f;b.Q.value=q;o.connect(b);o2.connect(b);const bg=c.createGain();bg.gain.value=[1,.6,.25][i];b.connect(bg);bg.connect(g);});
    g.connect(mBus());o.start(t);o2.start(t);o.stop(t+dur+1.1);o2.stop(t+dur+1.1);}                                                         // 合唱「啊」
};
function musBar(t){
  const L=SND.level=musLevel(),i=SND.beat%MUS.prog.length,[bass,ch]=MUS.prog[i],bt=60/MUS.bpm,bar=4*bt;SND.beat++;
  ORCH.lowstr(bass,t,bar*.95,L>=1?1:.8);ch.forEach(n=>ORCH.strings(n,t,bar*.95,L>=2?1.15:1));                                // 弦樂鋪底
  // 主題：每 8 小節一句，依拍數在這一小節內演奏；待命＝法國號，決戰＝小號高八度＋法國號
  {let pos=0;const start=(i%8)*4;for(const [n,d] of MUS.mel){if(pos>=start+4||pos>=32)break;
      if(n&&pos>=start){const s0=(pos-start)*bt,len=d*bt*.92;if(L>=2){ORCH.trumpet(n,t+s0,len,1);ORCH.horn(n-12,t+s0,len,.8);}else ORCH.horn(n-12,t+s0,len,L>=1?1:.85);}
      pos+=d;}}
  if(L===0){if(i%2===0)ORCH.timp(bass<45?bass+12:bass,t,.5);return;}
  for(let b=0;b<8;b++)ORCH.spic(bass+(b%2?12:0),t+b*bt/2,L>=2?1.1:.85);                                                      // 低音弦樂八分音符跳弓
  ORCH.timp(bass<45?bass+12:bass,t,.8);ORCH.timp(bass<45?bass+12:bass,t+2*bt,.6);
  if(L>=2){ORCH.stab(ch.map(n=>n-12),t+3*bt,1);ORCH.snare(t+bt,.8);ORCH.snare(t+3*bt,.9);for(let k=0;k<4;k++)ORCH.timp(bass<45?bass+12:bass,t+3*bt+k*bt/4,.35+k*.1);
    ORCH.choir(ch[0],t,bar*.95,.9);if(i%4===3)ORCH.cym(t+2*bt,2*bt);}
}
function sndMusic(){
  if(!SND.ctx)return;if(SND.timer){clearInterval(SND.timer);SND.timer=null;}
  if(SND.files.music){const a=SND.files.music;a.loop=true;a.volume=SND.vol.mus*2;if(sndMusOn())a.play().catch(()=>{});else a.pause();return;}
  if(!sndMusOn())return;
  SND.next=Math.max(SND.next,SND.ctx.currentTime+.1);
  SND.timer=setInterval(()=>{if(!sndMusOn()||document.hidden)return;const bar=4*60/MUS.bpm;while(SND.next<SND.ctx.currentTime+1.2){musBar(SND.next);SND.next+=bar;}},250);
}
function sndTurn(){setTimeout(()=>{if(typeof humanTurn==='function'&&humanTurn())sfx('turn');},200);}
// ---- 結局音樂（約 10 秒）：背景配樂 1.5 秒淡出，同時在獨立的聲道接上結局曲；播完後背景配樂從「待命」段落慢慢淡入 ----
function cueBus(){if(SND.cbus)return SND.cbus;const c=SND.ctx,g=c.createGain(),rv=c.createConvolver(),rg=c.createGain();rv.buffer=SND.rev?SND.rev.buffer:sMakeIR(c);rg.gain.value=.75;
  g.gain.value=SND.vol.mus;g.connect(SND.out);const pre=c.createGain();pre.connect(g);pre.connect(rv);rv.connect(rg);rg.connect(g);SND.cbus=pre;return pre;}
const CUE={
  win(t){const b=60/80;                                                                                         // D 大調凱旋：定音鼓滾奏＋鈸 → 小號號角 → G、A → D 大調收尾
    for(let k=0;k<10;k++)ORCH.timp(50,t+k*.1,.15+k*.06);ORCH.cym(t,1.1);
    const T=t+1.1;[[74,0,.45],[78,.5,.45],[81,1,.45],[86,1.5,2.1]].forEach(([n,d,l])=>{ORCH.trumpet(n,T+d,l,1.25);ORCH.horn(n-12,T+d,l,1);});
    ORCH.timp(50,T,1);[62,66,69].forEach(n=>ORCH.strings(n,T,2.4,1.1));ORCH.lowstr(38,T,2.4,1.1);
    const U=T+2.6;[[[55,59,62],43],[[57,61,64],45]].forEach(([ch,bs],k)=>{ch.forEach(n=>ORCH.strings(n+12,U+k*b*2,b*2,1.1));ORCH.lowstr(bs,U+k*b*2,b*2,1);ORCH.stab(ch,U+k*b*2,1);ORCH.timp(bs+12,U+k*b*2,.8);});
    const V=U+b*4;[62,66,69,74].forEach(n=>ORCH.strings(n,V,3.4,1.2));[74,78,81].forEach(n=>ORCH.horn(n-12,V,3.2,1));ORCH.trumpet(86,V,3,1.1);ORCH.choir(62,V,3.2,1);ORCH.lowstr(38,V,3.4,1.2);ORCH.timp(50,V,1);ORCH.cym(V-.9,.9);},
  lose(t){                                                                                                      // D 小調輓歌：低音持續 → 法國號下行 → B♭、Gm、A → D 小調淡出
    ORCH.lowstr(38,t,9.5,.9);ORCH.timp(38,t,.5);
    [[69,0,1.2],[67,1.2,.8],[65,2,1.2],[64,3.2,.8],[62,4,2.4]].forEach(([n,d,l])=>ORCH.horn(n,t+.6+d,l,.9));
    [[[62,65,69],0],[[58,62,65],1.6],[[55,58,62],3.2],[[57,61,64],4.8]].forEach(([ch,d])=>ch.forEach(n=>ORCH.strings(n,t+.4+d,1.7,.85)));
    ORCH.choir(62,t+6.4,3.2,.7);[62,65,69].forEach(n=>ORCH.strings(n,t+6.4,3.4,.8));ORCH.timp(38,t+6.4,.4);}
};
function sndEnd(win){
  if(!SND.ctx||SND.mode==='off')return;const now=SND.ctx.currentTime;if(SND.endT&&now-SND.endT<12)return;SND.endT=now;
  if(SND.timer){clearInterval(SND.timer);SND.timer=null;}
  SND.mus.gain.cancelScheduledValues(now);SND.mus.gain.setValueAtTime(SND.mus.gain.value,now);SND.mus.gain.linearRampToValueAtTime(0,now+1.5); // 背景配樂淡出
  if(SND.mode==='all'){SND.cueOn=true;try{CUE[win?'win':'lose'](now+.3);}finally{SND.cueOn=false;}}
  else{SND.cueOn=true;try{SFX[win?'win':'lose'](now+.05);}finally{SND.cueOn=false;}}
  setTimeout(()=>{if(!SND.ctx)return;const t=SND.ctx.currentTime;SND.beat=0;SND.next=t+.2;SND.mus.gain.cancelScheduledValues(t);SND.mus.gain.setValueAtTime(0,t);SND.mus.gain.linearRampToValueAtTime(SND.vol.mus,t+4);sndMusic();},10800); // 播完後背景配樂淡入
}
// ---- 工具列按鈕：全開 → 只有音效 → 靜音 ----
function sndBtnSync(){const b=$('#btnSnd');if(!b)return;const M={all:['🔊','聲音：配樂＋音效'],sfx:['🔉','聲音：只有音效'],off:['🔇','聲音：靜音']}[SND.mode];
  b.innerHTML=M[0]+'<span class="bl"> '+M[1].replace('聲音：','')+'</span>';b.title=M[1]+'（點一下切換：配樂＋音效 → 只有音效 → 靜音）';b.setAttribute('aria-label',M[1]);}
{const b=$('#btnSnd');if(b){b.onclick=()=>{SND.mode=SND.mode==='all'?'sfx':SND.mode==='sfx'?'off':'all';try{localStorage.setItem('tsl-snd',SND.mode);}catch(e){}sndInit();sndBtnSync();sndMusic();if(SND.mode!=='off')sfx('turn');};sndBtnSync();}}
