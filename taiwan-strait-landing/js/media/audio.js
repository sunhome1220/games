'use strict';
/* ---------- 配樂與音效（2026-12-10）----------
   全部用 Web Audio 即時合成，不需要音檔、沒有版權問題；隨機只用 NR()（不吃戰局種子）。
   可替換音檔：在 SND_FILES 填檔名，例如 SND_FILES.boom='sfx/boom.mp3'，有設定就改播音檔（載入失敗時退回合成）。
   可用的名稱：launch_bm、launch_cm、launch_asm、boom、boom_sea、intercept、jet、sonar、heli、turn、win、lose、music（整首循環配樂）。
   瀏覽器規定要使用者先點一下才能出聲：第一次點擊或按鍵後才啟動。設定（全開／只有音效／靜音）記在這台裝置。 */
const SND_FILES={};
const SND={ctx:null,out:null,mus:null,fx:null,noise:null,mode:'all',vol:{mus:.16,fx:.32},last:{},voices:0,beat:0,next:0,timer:null,level:0,files:{}};
try{const m=localStorage.getItem('tsl-snd');if(m==='all'||m==='sfx'||m==='off')SND.mode=m;}catch(e){}
const sndFxOn=()=>!!SND.ctx&&SND.mode!=='off'&&!(typeof FXOFF!=='undefined'&&FXOFF)&&!(typeof S!=='undefined'&&S&&S.rec)&&!(typeof REC!=='undefined'&&REC.quiet)&&!document.hidden;
const sndMusOn=()=>!!SND.ctx&&SND.mode==='all';
function sndInit(){
  if(SND.ctx)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  try{SND.ctx=new AC();}catch(e){return;}
  const c=SND.ctx;SND.out=c.createDynamicsCompressor();SND.out.connect(c.destination);
  SND.mus=c.createGain();SND.mus.gain.value=SND.vol.mus;SND.mus.connect(SND.out);
  SND.fx=c.createGain();SND.fx.gain.value=SND.vol.fx;SND.fx.connect(SND.out);
  const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=NR()*2-1;SND.noise=b;
  for(const [k,u] of Object.entries(SND_FILES)){const a=new Audio(u);a.preload='auto';a.addEventListener('canplaythrough',()=>{SND.files[k]=a;},{once:true});}
  sndMusic();
}
['pointerdown','keydown'].forEach(ev=>addEventListener(ev,()=>{sndInit();if(SND.ctx&&SND.ctx.state==='suspended')SND.ctx.resume();},{capture:true}));
// ---- 合成用的小零件 ----
function sEnv(g,t,a,peak,dec){g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,peak),t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+dec);}
function sNoise(t,dur,{type='lowpass',f0=800,f1=f0,q=1,peak=.5,a=.01,bus}={}){
  const c=SND.ctx,src=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain();src.buffer=SND.noise;src.loop=true;
  fl.type=type;fl.Q.value=q;fl.frequency.setValueAtTime(f0,t);fl.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  sEnv(g,t,a,peak,dur);src.connect(fl);fl.connect(g);g.connect(bus||SND.fx);src.start(t,NR()*1.5);src.stop(t+a+dur+.05);
}
function sTone(t,dur,{type='sine',f0=440,f1=f0,peak=.3,a=.01,bus,det=0}={}){
  const c=SND.ctx,o=c.createOscillator(),g=c.createGain();o.type=type;o.detune.value=det;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
  sEnv(g,t,a,peak,dur);o.connect(g);g.connect(bus||SND.fx);o.start(t);o.stop(t+a+dur+.05);
}
// 每種聲音的最短間隔與同時發聲上限：齊射幾十發時不會變成噪音
function sGate(k,gap){const n=performance.now();if(SND.voices>14||(SND.last[k]&&n-SND.last[k]<gap))return false;SND.last[k]=n;SND.voices++;setTimeout(()=>{SND.voices=Math.max(0,SND.voices-1);},900);return true;}
function sFile(k){const a=SND.files[k];if(!a)return false;try{const b=a.cloneNode();b.volume=Math.min(1,SND.vol.fx*2.5);b.play();}catch(e){return false;}return true;}
// ---- 音效 ----
const SFX={
  launch_bm(t){sNoise(t,1.4,{f0:180,f1:900,q:.7,peak:.55,a:.08});sTone(t,1.2,{f0:55,f1:38,peak:.25,a:.05});},     // 彈道飛彈：低沉的推進轟鳴
  launch_cm(t){sNoise(t,.9,{type:'bandpass',f0:500,f1:1600,q:1.2,peak:.35,a:.05});},                               // 巡弋飛彈：渦扇的嘶聲
  launch_asm(t){sNoise(t,.6,{type:'bandpass',f0:900,f1:2600,q:1.5,peak:.38,a:.02});sTone(t,.15,{type:'triangle',f0:180,f1:90,peak:.15});}, // 艦射、空射反艦飛彈
  arty(t){sNoise(t,.35,{f0:600,f1:120,peak:.45,a:.005});sTone(t,.25,{f0:90,f1:45,peak:.3,a:.004});},              // 砲擊：短促的悶響
  boom(t,big){const k=big?1.3:1;sNoise(t,1.1*k,{f0:1400,f1:90,peak:.7,a:.004});sTone(t,.9*k,{f0:70,f1:28,peak:.5,a:.004});
    sNoise(t+.04,.5,{type:'highpass',f0:3000,f1:1500,peak:.12,a:.002});},                                          // 爆炸：低頻衝擊＋碎裂聲
  boom_sea(t){SFX.boom(t,false);sNoise(t+.1,1.3,{type:'bandpass',f0:1800,f1:600,q:.6,peak:.22,a:.08});},         // 海面爆炸：多一層水花
  splash(t){sNoise(t,.8,{type:'bandpass',f0:1500,f1:500,q:.7,peak:.18,a:.03});},                                 // 未命中落海
  intercept(t){sNoise(t,.18,{type:'highpass',f0:2500,f1:1800,peak:.4,a:.002});sTone(t,.12,{type:'square',f0:1200,f1:500,peak:.06});}, // 攔截：清脆的爆裂
  jet(t){sNoise(t,1.6,{type:'bandpass',f0:1400,f1:420,q:1.1,peak:.3,a:.35});},                                    // 戰機掠過（都卜勒降頻）
  heli(t){const c=SND.ctx,src=c.createBufferSource(),fl=c.createBiquadFilter(),g=c.createGain(),lfo=c.createOscillator(),lg=c.createGain();
    src.buffer=SND.noise;src.loop=true;fl.type='lowpass';fl.frequency.value=500;lfo.frequency.value=13;lg.gain.value=.12;lfo.connect(lg);lg.connect(g.gain);
    sEnv(g,t,.15,.18,1.2);src.connect(fl);fl.connect(g);g.connect(SND.fx);src.start(t);lfo.start(t);src.stop(t+1.5);lfo.stop(t+1.5);}, // 直升機旋翼
  sonar(t){sTone(t,1.6,{f0:1150,f1:1100,peak:.22,a:.004});sTone(t+.45,1.2,{f0:1150,f1:1100,peak:.07,a:.004});},   // 潛艦聲納
  turn(t){sTone(t,.35,{type:'triangle',f0:660,peak:.12});sTone(t+.12,.5,{type:'triangle',f0:990,peak:.1});},       // 輪到你操作
  win(t){[0,4,7,12].forEach((n,i)=>sTone(t+i*.12,1.6,{type:'triangle',f0:293.7*2**(n/12),peak:.12,bus:SND.mus}));},
  lose(t){[0,3,7].forEach((n,i)=>sTone(t+i*.25,2.2,{type:'sawtooth',f0:146.8*2**(n/12),peak:.05,bus:SND.mus}));sTone(t,2.4,{f0:73.4,peak:.2,bus:SND.mus});}
};
function sfx(name,delayMs,arg){
  if(!sndFxOn()||!SFX[name])return;if(!sGate(name,name==='boom'||name==='boom_sea'?90:60))return;
  const go=()=>{if(!sndFxOn())return;if(!sFile(name))SFX[name](SND.ctx.currentTime+.01,arg);};
  if(delayMs>0)setTimeout(go,delayMs);else go();
}
// ---- 動畫對應的音效：在 runFx 開始時呼叫；命中聲依飛行時間延後 ----
function sfxFx(o){
  if(!sndFxOn()||!o)return;const k=typeof fxK==='function'?fxK():1,arr=()=>{try{return fxArrive(o)*k;}catch(e){return 800*k;}};
  const end=(hit,sea,ad)=>{const d=arr();if(ad==='int'&&!hit)sfx('intercept',d);else if(hit)sfx(sea?'boom_sea':'boom',d);else if(sea)sfx('splash',d);else sfx('arty',d);};
  switch(o.t){
    case 'air':sfx(o.k==='bm'||o.k==='hs'?'launch_bm':o.k==='bomb'?'jet':'launch_cm');end(o.hit,o.tsea,o.ad);break;
    case 'salvo':sfx('launch_asm');end(o.hits>0,true,o.I>0&&!o.hits?'int':null);break;
    case 'msl':case 'tfa':sfx('launch_asm');end(o.hit,o.tsea||o.sea,o.ad);break;
    case 'hmr':sfx('launch_bm');end(o.hit,false);break;
    case 'atk':sfx('arty');end(o.hit,o.tsea,null);break;
    case 'sub':sfx('sonar');end(o.hit,true,null);break;
    case 'cva':case 'capx':sfx('jet');if(o.t==='cva')end(o.hit,true,o.ad);else sfx('intercept',arr());break;
    case 'drop':sfx('jet');break;
    case 'helo':sfx('heli');break;
    case 'dead':sfx('boom',0,true);break;
  }
}
// ---- 配樂：D 小調的弦樂鋪底＋低音＋戰鼓；緊張度依戰況（0＝開場與待命、1＝交戰、2＝登陸或決戰）----
const MUS={bpm:72,prog:[[62,65,69],[58,62,65],[53,57,60],[57,61,64]]}; // Dm、B♭、F、A（MIDI 音高）
const mtof=n=>440*2**((n-69)/12);
function musLevel(){if(typeof S==='undefined'||!S||!S.started)return 0;if(S.over)return 0;
  const landed=S.units&&S.units.some(u=>u.side==='atk'&&!u.ship&&hexOf(u)&&(hexOf(u).isl==='TW'||hexOf(u).isl==='PH'));return landed||S.turn>=S.T-1?2:1;}
function musBar(t){
  const L=SND.level=musLevel(),ch=MUS.prog[SND.beat%MUS.prog.length],bar=4*60/MUS.bpm;SND.beat++;
  ch.forEach((n,i)=>{sTone(t,bar*.95,{type:'sawtooth',f0:mtof(n),peak:.035,a:bar*.35,bus:SND.musPad,det:i*4-4});sTone(t,bar*.95,{type:'sawtooth',f0:mtof(n),peak:.03,a:bar*.35,bus:SND.musPad,det:7});});
  if(L>=1){sTone(t,bar*.9,{f0:mtof(ch[0]-24),peak:.18,a:.05,bus:SND.mus});
    for(let b=0;b<4;b++){const tb=t+b*bar/4;if(b===0||b===2||L>=2)sTone(tb,.4,{f0:110,f1:42,peak:L>=2?.42:.32,a:.004,bus:SND.mus});
      if(L>=2&&(b===1||b===3))sNoise(tb,.25,{type:'bandpass',f0:240,f1:160,q:1.2,peak:.18,a:.004,bus:SND.mus});}}
}
function sndMusic(){
  if(!SND.ctx)return;if(SND.timer){clearInterval(SND.timer);SND.timer=null;}
  if(SND.files.music){const a=SND.files.music;a.loop=true;a.volume=SND.vol.mus*2;if(sndMusOn())a.play().catch(()=>{});else a.pause();return;}
  if(!sndMusOn())return;
  if(!SND.musPad){const c=SND.ctx;SND.musPad=c.createBiquadFilter();SND.musPad.type='lowpass';SND.musPad.frequency.value=900;SND.musPad.connect(SND.mus);}
  SND.next=Math.max(SND.next,SND.ctx.currentTime+.1);
  SND.timer=setInterval(()=>{if(!sndMusOn()||document.hidden)return;const bar=4*60/MUS.bpm;while(SND.next<SND.ctx.currentTime+1){SND.musPad.frequency.value=SND.level>=2?1500:SND.level>=1?1100:800;musBar(SND.next);SND.next+=bar;}},250);
}
function sndTurn(){setTimeout(()=>{if(typeof humanTurn==='function'&&humanTurn())sfx('turn');},200);}
function sndEnd(win){if(!SND.ctx||SND.mode==='off')return;if(SND.timer){clearInterval(SND.timer);SND.timer=null;}SFX[win?'win':'lose'](SND.ctx.currentTime+.05);setTimeout(()=>sndMusic(),6000);}
// ---- 工具列按鈕：全開 → 只有音效 → 靜音 ----
function sndBtnSync(){const b=$('#btnSnd');if(!b)return;const M={all:['🔊','聲音：配樂＋音效'],sfx:['🔉','聲音：只有音效'],off:['🔇','聲音：靜音']}[SND.mode];
  b.innerHTML=M[0]+'<span class="bl"> '+M[1].replace('聲音：','')+'</span>';b.title=M[1]+'（點一下切換：配樂＋音效 → 只有音效 → 靜音）';b.setAttribute('aria-label',M[1]);}
{const b=$('#btnSnd');if(b){b.onclick=()=>{SND.mode=SND.mode==='all'?'sfx':SND.mode==='sfx'?'off':'all';try{localStorage.setItem('tsl-snd',SND.mode);}catch(e){}sndInit();sndBtnSync();sndMusic();if(SND.mode!=='off')sfx('turn');};sndBtnSync();}}
