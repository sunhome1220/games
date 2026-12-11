'use strict';
/* 音效的物理模型合成（2026-12-11）：開局後在背景把爆炸、砲擊、發射、攔截、落海等音效逐一預先算成音訊緩衝區（每種 3 個略有不同的版本，輪流播放），
   播放時再接上 audio.js 的左右定位與遠近（sOut）。還沒算好之前沿用 audio.js 的即時合成。隨機只用 NR()（動畫亂數，不吃戰局種子）。
   模型：
   - 衝擊波：Friedlander 波形 p(t)=(1−t/Td)·e^(−b·t/Td)（正壓相後接負壓相），Td 隨爆炸規模變長（★推估：數 ms～十數 ms）
   - 地面反射：同一個衝擊波延遲數 ms、較悶較小，再疊一次
   - 火球轟鳴與滾雷尾音：褐噪音＋低通濾波，截止頻率隨時間下降；尾音有緩慢起伏（地形造成的多重回音）
   - 遠方回音：前 0.3 秒的聲音再延遲 0.25～1.4 秒、更悶更小，左右交替
   - 火箭發動機：寬頻噪音＋不對稱的正向尖峰（火箭噴流特有的「劈啪」顆粒），升空遠離時變小、變悶
   - 水柱：低頻悶響＋嘶聲＋水花落下的細碎拍打聲 */
const SFXB={buf:{},queue:[],busy:false,idx:{}};
const SFXB_LIST={ // 名稱：[版本數, 產生函式, 播放音量]
  boom:[3,()=>bkBoom({size:.5}),.62],boom_big:[2,()=>bkBoom({size:1}),.75],boom_sea:[3,()=>bkBoom({size:.5,sea:true}),.62],
  arty:[3,()=>bkArty(),.5],launch_bm:[2,()=>bkRocket({dur:3.2,pop:1,crk:240}),.55],launch_asm:[3,()=>bkRocket({dur:1.8,pop:.8,crk:160,bright:1.4}),.5],
  launch_cm:[2,()=>bkCruise(),.48],intercept:[3,()=>bkIntercept(),.42],splash:[3,()=>bkSplash(),.4]};
// ---- 小工具（直接在陣列上運算）----
const bkSR=()=>SND.ctx.sampleRate;
function bkNoise(n,col){const a=new Float32Array(n);let b0=0,b1=0,b2=0,l=0;for(let i=0;i<n;i++){const w=NR()*2-1;
  if(col==='p'){b0=.99765*b0+w*.099;b1=.963*b1+w*.2965;b2=.57*b2+w*1.0526;a[i]=(b0+b1+b2+w*.1848)*.2;}else if(col==='b'){l=(l+.02*w)/1.02;a[i]=l*3.5;}else a[i]=w;}return a;}
function bkLP(x,fc){ // 一階低通；fc 可以是數字或 t（秒）→頻率的函式，每 64 個樣本更新一次
  const sr=bkSR(),f=typeof fc==='function'?fc:()=>fc;let y=0,a=0;for(let i=0;i<x.length;i++){if((i&63)===0)a=1-Math.exp(-2*Math.PI*Math.min(sr*.45,Math.max(10,f(i/sr)))/sr);y+=a*(x[i]-y);x[i]=y;}return x;}
function bkHP(x,fc){const sr=bkSR(),a=Math.exp(-2*Math.PI*fc/sr);let y=0,px=0;for(let i=0;i<x.length;i++){y=a*(y+x[i]-px);px=x[i];x[i]=y;}return x;}
function bkBP(x,f0,q){const sr=bkSR(),w=2*Math.PI*f0/sr,al=Math.sin(w)/(2*q),b0=al,b2=-al,a0=1+al,a1=-2*Math.cos(w),a2=1-al;let x1=0,x2=0,y1=0,y2=0;
  for(let i=0;i<x.length;i++){const y=(b0*x[i]+b2*x2-a1*y1-a2*y2)/a0;x2=x1;x1=x[i];y2=y1;y1=y;x[i]=y;}return x;}
function bkEnv(x,t0,att,tau){const sr=bkSR(),s=Math.floor(t0*sr);for(let i=0;i<x.length;i++){const t=(i-s)/sr;x[i]*=t<0?0:t<att?t/att:Math.exp(-(t-att)/tau);}return x;}
function bkMix(dst,src,t0,g){const s=Math.floor(t0*bkSR());for(let i=0;i<src.length&&i+s<dst.length;i++)if(i+s>=0)dst[i+s]+=src[i]*g;}
function bkFried(n,Td,b){const sr=bkSR(),a=new Float32Array(n),N=Math.min(n,Math.floor(Td*6*sr));for(let i=0;i<N;i++){const t=i/sr;a[i]=(1-t/Td)*Math.exp(-b*t/Td);}return a;} // 衝擊波（含負壓相）
function bkSlowAM(x,rate,depth){const sr=bkSR();let v=1,tg=1,k=0;for(let i=0;i<x.length;i++){if(k--<=0){tg=1-depth*NR();k=Math.floor(sr/rate*(.5+NR()));}v+=(tg-v)*.0004;x[i]*=v;}return x;}
function bkSpikes(n,t0,t1,rate,amp,width,decay){ // 一連串正向尖峰：密度 rate／秒，振幅隨時間 decay(t)；火箭噴流的劈啪聲、碎片、水花
  const sr=bkSR(),a=new Float32Array(n),w=Math.max(2,Math.floor(width*sr));let t=t0;
  while(t<t1){t+=-Math.log(1-NR()*.999)/rate;const s=Math.floor(t*sr),g=amp*decay(t)*Math.pow(NR(),1.5);for(let j=0;j<w*4&&s+j<n;j++)a[s+j]+=g*Math.exp(-j/w)*(j<2?1:(NR()*2-1)*.6+.4);}return a;}
function bkPack(L,R){let pk=0;for(let i=0;i<L.length;i++)pk=Math.max(pk,Math.abs(L[i]),Math.abs(R[i]));const g=pk>0?.95/pk:1,b=SND.ctx.createBuffer(2,L.length,bkSR());
  for(let i=0;i<L.length;i++){L[i]=Math.tanh(L[i]*g*1.2)/Math.tanh(1.2);R[i]=Math.tanh(R[i]*g*1.2)/Math.tanh(1.2);}b.copyToChannel(L,0);b.copyToChannel(R,1);return b;}
function bkEcho(L,R,src,n){ // 遠方地形回音：取前段聲音，延遲後更悶、更小，左右交替
  for(let k=0;k<n;k++){const d=.25+k*.28+NR()*.15,g=.22*Math.pow(.62,k),e=bkLP(Float32Array.from(src),900/(1+k*.6));bkMix(k%2?R:L,e,d,g);bkMix(k%2?L:R,e,d+.012,g*.55);}}
// ---- 爆炸：衝擊波＋地面反射＋火球轟鳴＋滾雷尾音＋碎片劈啪＋回音（海面：加水柱）----
function bkBoom(o){
  const sr=bkSR(),z=o.size,dur=2.6+z*1.6,n=Math.floor(dur*sr),L=new Float32Array(n),R=new Float32Array(n);
  const Td=.004+.009*z,sh=bkFried(n,Td,1.6);bkLP(sh,9000);bkMix(L,sh,0,1);bkMix(R,sh,0,1);
  const gr=bkLP(Float32Array.from(sh),2200);bkMix(L,gr,.006+.008*z,.55);bkMix(R,gr,.0065+.008*z,.55);       // 地面反射
  for(const C of [L,R]){
    const roar=bkEnv(bkLP(bkNoise(n,'b'),t=>200+3200*Math.exp(-t/(.18+.2*z))),0,.004,.22+.35*z);bkMix(C,roar,.002,1.3);           // 火球轟鳴
    const tail=bkSlowAM(bkEnv(bkLP(bkNoise(n,'b'),t=>90+260*Math.exp(-t/.8)),.05,.25,.9+1.1*z),4,.6);bkMix(C,tail,0,.9);            // 滾雷尾音
    const deb=bkHP(bkSpikes(n,.02,.9+.4*z,30+40*z,.5,.0015,t=>Math.exp(-t/.35)),1200);bkMix(C,deb,0,.6);                            // 碎片劈啪
  }
  const early=L.slice(0,Math.floor(.3*sr));bkEcho(L,R,early,3+Math.round(z*2));
  if(o.sea){for(const C of [L,R]){const col=bkEnv(bkBP(bkNoise(n,'p'),900,.6),.12,.12,1.1);bkMix(C,col,0,.9);
    const pat=bkBP(bkSpikes(n,.6,2.4,90,.35,.0008,t=>Math.exp(-(t-.6)/.8)),2500,.9);bkMix(C,pat,0,.8);}}
  return bkPack(L,R);
}
// ---- 砲擊（火砲／艦砲）：短而尖的砲口衝擊波＋地面反射＋短轟鳴＋回音 ----
function bkArty(){
  const sr=bkSR(),n=Math.floor(2.2*sr),L=new Float32Array(n),R=new Float32Array(n),sh=bkFried(n,.0028,1.3);
  bkMix(L,sh,0,1);bkMix(R,sh,0,1);const gr=bkLP(Float32Array.from(sh),3000);bkMix(L,gr,.004,.5);bkMix(R,gr,.0045,.5);
  for(const C of [L,R]){bkMix(C,bkEnv(bkLP(bkNoise(n,'b'),t=>150+2500*Math.exp(-t/.06)),0,.002,.12),0,1.1);bkMix(C,bkSlowAM(bkEnv(bkLP(bkNoise(n,'b'),160),.03,.08,.55),5,.5),0,.6);}
  bkEcho(L,R,L.slice(0,Math.floor(.2*sr)),3);return bkPack(L,R);
}
// ---- 火箭／飛彈發射：點火爆聲＋發動機噴流（寬頻＋劈啪尖峰），升空遠離後變小變悶 ----
function bkRocket(o){
  const sr=bkSR(),n=Math.floor((o.dur+1)*sr),L=new Float32Array(n),R=new Float32Array(n),T=o.dur,br=o.bright||1;
  const pop=bkLP(bkFried(n,.006,1.4),5000);bkMix(L,pop,0,o.pop);bkMix(R,pop,0,o.pop);
  const away=t=>t<.15?t/.15:1/(1+Math.pow((t-.15)/(T*.45),2)),cut=t=>(600+5000*br)/(1+t*1.5/T*3);
  for(const C of [L,R]){
    const roar=bkLP(bkNoise(n,'p'),cut);for(let i=0;i<n;i++)roar[i]*=away(i/sr);bkMix(C,roar,.02,1.4);
    const rum=bkLP(bkNoise(n,'b'),140);for(let i=0;i<n;i++)rum[i]*=away(i/sr);bkMix(C,rum,.02,1);
    const crk=bkLP(bkHP(bkSpikes(n,.05,T,o.crk,.9,.0006,t=>away(t)),700),t=>3000*br/(1+t*2/T));bkMix(C,crk,0,.7);
  }
  bkEcho(L,R,L.slice(0,Math.floor(.4*sr)),2);return bkPack(L,R);
}
// ---- 巡弋飛彈：固體助推器（約 1 秒）→ 渦輪噴射引擎的嘯音與嘶聲，飛離時降頻變小 ----
function bkCruise(){
  const sr=bkSR(),n=Math.floor(3.4*sr),L=new Float32Array(n),R=new Float32Array(n);
  const pop=bkLP(bkFried(n,.005,1.4),5000);bkMix(L,pop,0,.8);bkMix(R,pop,0,.8);
  const boost=t=>t<.08?t/.08:t<.9?1:Math.exp(-(t-.9)/.15),jet=t=>t<.7?0:Math.min(1,(t-.7)/.3)*Math.exp(-(t-1)/1.1);
  for(const C of [L,R]){
    const b=bkLP(bkNoise(n,'p'),3500);for(let i=0;i<n;i++)b[i]*=boost(i/sr);bkMix(C,b,0,1.3);
    const crk=bkHP(bkSpikes(n,.03,.9,180,.8,.0006,boost),800);bkMix(C,crk,0,.6);
    const wh=bkNoise(n,'w');bkBP(wh,3600,9);for(let i=0;i<n;i++)wh[i]*=jet(i/sr);bkMix(C,wh,0,1.6);
    const hs=bkLP(bkNoise(n,'p'),t=>4000/(1+t));for(let i=0;i<n;i++)hs[i]*=jet(i/sr);bkMix(C,hs,0,.7);
  }
  return bkPack(L,R);
}
// ---- 空中攔截：高空的兩聲悶爆（攔截彈近炸＋目標殉爆），傳下來只剩低頻，接長長的滾雷 ----
function bkIntercept(){
  const sr=bkSR(),n=Math.floor(3.2*sr),L=new Float32Array(n),R=new Float32Array(n),gap=.06+NR()*.1;
  const a=bkLP(bkFried(n,.009,1.5),1400),b=bkLP(bkFried(n,.012,1.5),1100);
  for(const C of [L,R]){bkMix(C,a,0,1);bkMix(C,b,gap,.8);bkMix(C,bkSlowAM(bkEnv(bkLP(bkNoise(n,'b'),t=>120+500*Math.exp(-t/.5)),.04,.2,1.3),3,.7),0,1);}
  bkEcho(L,R,L.slice(0,Math.floor(.25*sr)),5);return bkPack(L,R);
}
// ---- 落海（未命中）：入水悶響＋水柱嘶聲＋水花落下的拍打聲 ----
function bkSplash(){
  const sr=bkSR(),n=Math.floor(2.4*sr),L=new Float32Array(n),R=new Float32Array(n),th=bkLP(bkFried(n,.01,1.2),350);
  for(const C of [L,R]){bkMix(C,th,0,.8);bkMix(C,bkEnv(bkBP(bkNoise(n,'p'),1100,.7),.03,.08,.7),0,1);
    bkMix(C,bkBP(bkSpikes(n,.4,2.2,110,.5,.0007,t=>Math.exp(-(t-.4)/.6)),2800,1),0,.9);}
  return bkPack(L,R);
}
// ---- 背景預算：一次算一個緩衝區，間隔讓出主執行緒，避免卡頓 ----
function sfxBakeStart(){
  if(SFXB.queue.length||Object.keys(SFXB.buf).length||!SND.ctx)return;
  for(const [k,[v]] of Object.entries(SFXB_LIST))for(let i=0;i<v;i++)SFXB.queue.push(k);
  const step=()=>{const k=SFXB.queue.shift();if(!k)return;try{(SFXB.buf[k]=SFXB.buf[k]||[]).push(SFXB_LIST[k][1]());}catch(e){SFXB.queue.length=0;return;}later(step);};
  const later=f=>window.requestIdleCallback?requestIdleCallback(f,{timeout:1500}):setTimeout(f,120);setTimeout(()=>later(step),400);
}
// 播放預算好的音效；沒有（還沒算好）就回傳 false，由呼叫端改用即時合成
function sfxBaked(name,t,arg){
  const key=name==='boom'&&arg?'boom_big':name,B=SFXB.buf[key];if(!B||!B.length)return false;
  const i=SFXB.idx[key]=((SFXB.idx[key]||0)+1)%B.length,c=SND.ctx,s=c.createBufferSource(),g=c.createGain();
  s.buffer=B[i];s.playbackRate.value=.94+NR()*.12;g.gain.value=SFXB_LIST[key][2];s.connect(g);g.connect(sOut(null,.25));s.start(t);
  if(key==='boom_big'||key==='boom'||key==='boom_sea')sndDuck(key==='boom_big'?.45:.7);
  return true;
}
