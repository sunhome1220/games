'use strict';
/* ---------- 分享局面連結（2026-12-07）----------
   把目前局面（存檔內容）壓縮後放進網址的 #tsl= 之後；對方開連結就能從同一局面接手。這是「接力」：兩邊各自在自己的瀏覽器繼續，沒有即時同步。
   縮小：去掉每回合開頭快照（turnStart，只用在回合報告）、戰報只留最近 12 筆、各格所有權（owner）改成一個字串；再用 gzip（CompressionStream）＋ base64url。 */
const SHARE_TAG='#tsl=',SHARE_LOG=12;
const shareKeys=()=>Object.keys(TER).sort();
function shareOwnerPack(S2){ // owner（格子→陣營）換成「依排序後的格子 key，每格一個字元」；遇到太多種值就維持原樣
  const o=S2.owner||{},vals=[...new Set(Object.values(o))];if(vals.length>30)return;
  const ks=shareKeys();let t='';for(const k of ks){const v=o[k];t+=v===undefined?'-':vals.indexOf(v).toString(36);}
  S2.ownC=t;S2.ownV=vals;S2.ownN=ks.length;delete S2.owner;
}
function shareOwnerExpand(S2){ // saveApply 讀檔時呼叫
  const ks=shareKeys();if(S2.ownN!==ks.length)throw new Error('地圖格子數不符，這個連結來自不同版本');
  const o={};for(let i=0;i<ks.length;i++){const c=S2.ownC[i];if(c!=='-')o[ks[i]]=S2.ownV[parseInt(c,36)];}
  S2.owner=o;delete S2.ownC;delete S2.ownV;delete S2.ownN;
}
function shareObj(){
  const o=saveObj();delete o.S.turnStart;if(Array.isArray(o.S.log))o.S.log=o.S.log.slice(0,SHARE_LOG);shareOwnerPack(o.S);return o;
}
const b64u={enc(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');},
  dec(t){t=t.replace(/-/g,'+').replace(/_/g,'/');while(t.length%4)t+='=';const s=atob(t),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}};
async function shareStream(Ctor,u8){const cs=new Ctor('gzip'),w=cs.writable.getWriter();w.write(u8).catch(()=>{});w.close().catch(()=>{});return new Uint8Array(await new Response(cs.readable).arrayBuffer());}
async function shareEncode(){ // 'g'＋gzip，或 'r'＋原文（瀏覽器不支援壓縮時）
  const u8=new TextEncoder().encode(JSON.stringify(shareObj()));
  if(typeof CompressionStream==='function')try{return 'g'+b64u.enc(await shareStream(CompressionStream,u8));}catch(e){}
  return 'r'+b64u.enc(u8);
}
async function shareDecode(code){
  code=String(code||'').trim();const i=code.indexOf(SHARE_TAG);if(i>=0)code=code.slice(i+SHARE_TAG.length);
  if(!code||!/^[gr]/.test(code))throw new Error('分享碼格式不對');
  let u8=b64u.dec(code.slice(1));if(code[0]==='g'){if(typeof DecompressionStream!=='function')throw new Error('這個瀏覽器不支援解壓縮');u8=await shareStream(DecompressionStream,u8);}
  return JSON.parse(new TextDecoder().decode(u8));
}
const shareLink=code=>location.origin+location.pathname+SHARE_TAG+code;
async function shareCopy(){ // 設定頁「複製分享連結」
  if(!saveCan())return toast('目前沒有進行中的戰局可以分享',2800);
  try{const link=shareLink(await shareEncode());let ok=false;try{await navigator.clipboard.writeText(link);ok=true;}catch(e){}
    if(ok)toast('已複製分享連結（約 '+Math.ceil(link.length/1024)+' KB）；對方開啟後可從這個局面接手',4200);else prompt('複製這段分享連結：',link);
  }catch(e){toast('產生分享連結失敗：'+e.message,3600);}
}
function shareOffer(o,onDone){ // 收到分享：選要操作哪一方
  const Sx=o.S||{},ph=Sx.phase==='def'?'守方':'攻方',side=Sx.phase==='def'?'def':'atk',other=side==='atk'?'def':'atk',nm=x=>x==='atk'?'攻方':'守方';
  mboxSet('');const m=$('#mbox');$('#modal').hidden=false;
  m.innerHTML='<h3>收到分享的戰局</h3><div class="hint">第 '+(Sx.turn||'?')+' 回合・'+((typeof ERA!=='undefined'&&ERA[Sx.era])?ERA[Sx.era].n:Sx.era)+'・現在是'+ph+'階段（來自遊戲版本 '+(o.app||'?')+'）。從這個局面接手後，你和分享的人各自繼續，不會即時同步。<br>你要操作哪一方？</div>'+
    '<div class="btns" style="flex-wrap:wrap"><button id="shMe">'+nm(side)+'（現在輪到，電腦打'+nm(other)+'）</button><button class="ghost" id="shBoth">雙方輪流操作</button><button class="ghost" id="shNo">不載入</button></div>'+
    '<div class="dd">想操作'+nm(other)+'？目前是'+ph+'階段，電腦無法從中途接著打，請讓分享的人在'+nm(other)+'階段再分享一次。</div>';
  const go=side2=>{const e=saveApply(o);if(e){toast(e,4200);return;}
    const v=side2==='both'?'both':side;const el=$('#optSide');if(el)el.value=v;S.ctrl=v==='both'?{atk:'human',def:'human'}:{atk:side==='atk'?'human':'ai',def:side==='def'?'human':'ai'};
    $('#modal').hidden=true;mboxSet('');try{history.replaceState(null,'',location.pathname+location.search);}catch(_){}render();if(onDone)onDone();};
  $('#shMe').onclick=()=>go(side);$('#shBoth').onclick=()=>go('both');$('#shNo').onclick=()=>{$('#modal').hidden=true;try{history.replaceState(null,'',location.pathname+location.search);}catch(_){}};
}
async function shareOpen(text){ // 設定頁貼上分享碼，或開啟帶有分享連結的網址
  try{const o=await shareDecode(text);if(!o||!o.S||o.v!==SAVE_VER)throw new Error('這個分享的存檔版本不同，無法載入');if(!$('#home').hidden&&typeof homeClose==='function')homeClose();shareOffer(o);}
  catch(e){toast('無法載入分享的戰局：'+e.message,4200);}
}
window.addEventListener('load',()=>{if(location.hash.startsWith(SHARE_TAG))setTimeout(()=>shareOpen(location.hash),300);});
