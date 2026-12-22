const W=216,H=384,Z=3;
const out=document.getElementById('c'),O=out.getContext('2d');
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;return[c,g]};
const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), seg=(t,a,b)=>cl((t-a)/(b-a));
const io=x=>x<.5?2*x*x:1-2*(1-x)*(1-x), outE=x=>1-(1-x)**3, back=x=>{const c=1.9;return 1+(c+1)*(x-1)**3+c*(x-1)**2};
const R=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
const rng=s=>()=>((s=(s*16807)%2147483647)/2147483647);
const S={};const HEAD={};
const INK='#22131a';
async function load(){
  await new FontFace('J','url(../assets/fonts/jersey10.woff2)').load().then(f=>document.fonts.add(f));
  for(const n of ['gio_noel','doutor_varicocele','ze_duende','irma_duende']){const i=new Image();i.src=`../assets/${n}.png`;await i.decode();S[n.split('_')[0]]=i}
  const crop=(k,x0,y0,x1,y1,drop)=>{const[c,g]=mk(48,48);g.drawImage(S[k],0,0);const d=g.getImageData(0,0,48,48);
    for(let y=0;y<48;y++)for(let x=0;x<48;x++){const p=(y*48+x)*4;if(x<x0||x>x1||y<y0||y>y1||(drop&&drop(x,y,d.data[p],d.data[p+1],d.data[p+2])))d.data[p+3]=0}
    g.putImageData(d,0,0);HEAD[k]=c};
  crop('gio',9,0,39,35);crop('doutor',11,2,38,36);
  crop('ze',5,2,43,35,(x,y,r,g,b)=>(x>=38&&y>=27)||(x>=43&&y>=20&&y>17)||(y>=28&&x>30&&r>200&&g<90));
  crop('irma',8,1,40,41,(x,y,r,g,b)=>y>35&&x>14&&x<34);
}
const px=(k,x,y)=>{const d=HEAD[k].getContext('2d').getImageData(x,y,1,1).data;return`rgb(${d[0]},${d[1]},${d[2]})`};
function text(s,x,y,size,col,al='left',ol=null){O.font=`${size*Z}px J`;O.textAlign=al;O.textBaseline='top';if(ol){O.lineJoin='round';O.lineWidth=2.4*Z;O.strokeStyle=ol;O.strokeText(s,x*Z,y*Z)}O.fillStyle=col;O.fillText(s,x*Z,y*Z)}
function typed(lines,t,t0,cps,x,y,size,col,lh=1){let n=Math.floor(Math.max(0,t-t0)*cps);lines.forEach((l,i)=>{text(l.slice(0,Math.max(0,n)),x,y+i*size*lh,size,col);n-=l.length});}
const blinkAt=(t,a)=>a.some(b=>t>=b&&t<b+.13);
const talking=(t,a,b)=>t>=a&&t<b&&Math.floor(t*9)%2===0;
// rosto: cabeça original com piscada e boca
function face(g,k,x,y,{blink=false,open=false,shut=false,smile=0}={}){
  g.drawImage(HEAD[k],x,y);
  const E={gio:[[17,23,3,3],[29,23,3,3]],doutor:[[19,20,4,2],[28,20,4,2]],ze:[[16,23,4,4],[28,23,4,4]],irma:[[17,23,5,4],[27,23,5,4]]}[k];
  const sk=px(k,24,22);
  if(blink||shut)E.forEach(([a,b,w,h])=>{R(g,x+a,y+b,w,h,sk);R(g,x+a,y+b+h-1,w,1,INK)});
  if(open){const M={gio:[21,32,6,3],doutor:[21,30,7,3],ze:[22,31,5,3],irma:[22,31,5,3]}[k];R(g,x+M[0],y+M[1],M[2],M[3],'#5a1c24');R(g,x+M[0]+1,y+M[1],M[2]-2,1,'#f4efe6')}
  if(smile&&k==='gio'){R(g,x+27,y+31,2,1,'#b0544f');R(g,x+29,y+30,1,1,'#b0544f')}
}
function limb(g,x0,y0,x1,y1,w,c){const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);for(let i=0;i<=n;i++)R(g,x0+(x1-x0)*i/n-w/2,y0+(y1-y0)*i/n-w/2,w,w,c)}
const OUT={gio:{t:'#d8352f',d:'#a92629',leg:'#b52a2b',boot:'#2a1a1c',tr:'#f2ece2',sk:'#efc0a4'},doutor:{t:'#2b2c49',d:'#1f2038',leg:'#25263f',boot:'#e6e6ee',tr:'#3a3c60',sk:'#e2ac8a'},ze:{t:'#4a86c8',d:'#35679f',leg:'#2f7a3e',boot:'#7a4a24',tr:'#d9a441',sk:'#efc0a4'},irma:{t:'#f0e2bf',d:'#d8c59a',leg:'#2f7a3e',boot:'#7a4a24',tr:'#d9a441',sk:'#f1c6aa'}};
function mug(g,x,y,t,steam=true){R(g,x-4,y-4,9,9,INK);R(g,x+4,y-2,4,6,INK);R(g,x+4,y-1,3,4,'#7a1f2b');R(g,x+4,y,2,2,INK);R(g,x-3,y-3,7,7,'#8f2736');R(g,x-3,y-3,7,1,'#4a2416');R(g,x-2,y-1,1,4,'#b8485a');
  if(steam)for(let i=0;i<4;i++){const u=(t*.8+i/4)%1;g.globalAlpha=1-u;R(g,x-1+Math.sin(u*7+i)*2,y-7-u*13,u<.5?2:1,2,'#fff');g.globalAlpha=1}}
const [BC,BG]=mk(100,110);
// corpo inteiro: pés em (x,y)
function actor(g,k,x,y,o={}){
  const c=OUT[k],t=o.t||0,b=BG;b.clearRect(0,0,100,110);
  const fx=50,fy=100,small=k==='ze'?-3:0,LL=11+small;
  const w=o.walk;const step=w==null?0:Math.sin(w*Math.PI*2);const lift=w==null?0:Math.abs(Math.sin(w*Math.PI*2))*2;
  const sq=o.squash||0,br=w==null?(Math.sin(t*3+(o.ph||0))>0?1:0):0;
  const hip=fy-LL+sq-lift,sh=hip-15+br*0+Math.max(0,sq*.6);
  // pernas
  [[-5,step],[5,-step]].forEach(([dx,s])=>{const up=Math.max(0,s)*4;const kx=fx+dx+s*4;limb(b,fx+dx,hip-2,kx,fy-4-up,6,c.leg);R(b,kx-4+(s>0?-0:0),fy-4-up,9,4,c.boot);if(k==='gio')R(b,kx-4,fy-6-up,8,2,c.tr)});
  // tronco
  const tw=k==='gio'?24:20;for(let i=0;i<17;i++){const ww=tw-6+Math.min(6,i*1.4)+(i>12&&k!=='doutor'?2:0);R(b,fx-ww/2,sh+i+(sq>0?1:0),ww,1,i>13?c.d:c.t)}
  if(k==='gio'){R(b,fx-2,sh,4,17,c.tr);R(b,fx-13,sh+15,26,3,c.tr);R(b,fx-12,sh+9,24,3,'#2a1a1c');R(b,fx-3,sh+8,6,5,'#e0b040');R(b,fx-1,sh+10,2,1,'#2a1a1c')}
  if(k==='doutor'){R(b,fx-4,sh,8,2,c.sk);R(b,fx-2,sh+2,4,2,c.sk);R(b,fx-7,sh+1,1,8,'#c5cad8');R(b,fx+6,sh+1,1,5,'#c5cad8');R(b,fx-8,sh+9,3,3,'#e8ecf5');R(b,fx+3,sh+8,5,4,c.tr);R(b,fx-10,sh+16,20,1,'#40426a')}
  if(k==='ze'){R(b,fx-10,sh+11,20,2,'#7a4a24');R(b,fx-2,sh+10,4,4,'#d9a441')}
  if(k==='irma'){R(b,fx-1,sh+3,2,3,'#d9a441');for(let i=0;i<6;i++)R(b,fx-8+i*3,sh+5+(i%2)*5,1,1,'#cdb98c');for(let i=0;i<8;i++)R(b,fx-10-i*.4,sh+12+i,20+i*.8,1,c.t)}
  // braços
  const L=o.L||[-14,14+Math.sin(t*3)*.6-step*0],Rr=o.R||[14,14+Math.sin(t*3)*.6];
  const sw=w==null?0:step*5;
  const arm=(sx,[ax,ay],front)=>{limb(b,fx+sx,sh+4,fx+ax,sh+ay,6,front?c.t:c.d);if(k==='gio')R(b,fx+ax-3,sh+ay-3,6,3,c.tr);R(b,fx+ax-2,sh+ay-1,5,5,c.sk)};
  arm(-9,[L[0]+(o.L?0:sw),L[1]],true);
  const headY=sh-33+br+(o.nod||0)+Math.round(sq*.4), headX=fx-24+(o.lean||0);
  const drawHead=()=>face(b,k,headX,headY,o);
  if(o.mugUp){drawHead();arm(9,Rr,true);mug(b,fx+Rr[0]-4,sh+Rr[1]-1,t,true)}
  else{ if(o.handUp){drawHead();arm(9,Rr,true)} else {arm(9,Rr,true);drawHead()} if(o.mug)mug(b,fx+Rr[0]+2,sh+Rr[1]-2,t,true)}
  if(k==='ze'){const hx=fx+Rr[0],hy=sh+Rr[1];limb(b,hx+1,hy+4,hx+3,hy-7,2,'#b9803f');R(b,hx+1,hy-10,5,3,'#b8c0cc');R(b,hx+1,hy-15,5,5,'#e4453c')}
  // contorno automático
  const d=b.getImageData(0,0,100,110),a=d.data,src=new Uint8Array(11000);for(let i=0;i<11000;i++)src[i]=a[i*4+3]>200?1:0;
  for(let yy=1;yy<109;yy++)for(let xx=1;xx<99;xx++){const i=yy*100+xx;if(!src[i]&&a[i*4+3]<20&&(src[i-1]||src[i+1]||src[i-100]||src[i+100])){a[i*4]=34;a[i*4+1]=19;a[i*4+2]=26;a[i*4+3]=255}}
  if(o.sil){for(let i=0;i<11000;i++)if(a[i*4+3]>200){a[i*4]=14;a[i*4+1]=10;a[i*4+2]=26}}
  b.putImageData(d,0,0);
  g.globalAlpha=.3;R(g,x-13,y-1,26,3,'#000');R(g,x-10,y+2,20,1,'#000');g.globalAlpha=1;
  g.drawImage(BC,Math.round(x)-50,Math.round(y-(o.jump||0))-100);
}
// sala
const TREE={cx:36,top:214};let SALA;
function sala(){const[c,g]=mk(W,424);const r=(x,y,w,h,k)=>R(g,x,y,w,h,k);
  r(0,0,W,H,'#4a2438');for(let x=0;x<W;x+=14)r(x,0,7,300,'#552b45');
  for(let x=0;x<W;x++)r(x,72+Math.sin(x/9)*3,1,4,'#2a7a3e');for(let x=6;x<W;x+=18)r(x,75+Math.sin(x/9)*3,3,3,'#e0343f');
  r(76,96,58,64,'#7d4825');r(80,100,50,56,'#142250');r(104,100,2,56,'#7d4825');r(80,126,50,2,'#7d4825');r(80,150,50,6,'#e8f0ff');
  // lareira
  r(84,262,56,90,'#7a3a34');for(let y=262;y<352;y+=6){r(84,y,56,1,'#5e2a28');for(let x=(y/6)%2?84:90;x<140;x+=12)r(x,y,1,6,'#5e2a28')}
  r(80,256,64,7,'#9a6032');r(80,262,64,1,'#5a3418');r(94,300,36,52,'#170c12');
  r(98,263,8,12,'#e0343f');r(98,263,8,3,'#f4efe6');r(98,273,11,4,'#e0343f');r(118,263,8,12,'#2f8a48');r(118,263,8,3,'#f4efe6');r(118,273,11,4,'#2f8a48');
  r(0,340,84,12,'#321827');r(140,340,76,12,'#321827');r(0,338,84,2,'#7d4825');r(140,338,76,2,'#7d4825');
  r(0,352,W,72,'#7a4a24');for(let y=352,k=0;y<424;y+=6,k++){r(0,y,W,1,'#64391a');for(let x=(k%2)*20;x<W;x+=40)r(x,y,1,6,'#64391a')}
  r(60,366,96,12,'#a02a36');r(62,368,92,8,'#c0404a');for(let x=66;x<152;x+=8)r(x,371,3,2,'#e8c060');
  [[222,30,14],[240,38,22],[262,44,30],[286,54,34]].forEach(([y0,h,hw])=>{for(let i=0;i<h;i++){const w=Math.round(2+hw*i/h);r(36-w,y0+i,w,1,'#2a7a3e');r(36,y0+i,w,1,'#1f6031')}});
  r(32,338,8,20,'#5a3418');r(35,215,3,9,'#ffd700');r(32,218,9,3,'#ffd700');
  r(4,346,14,12,'#3a6ee8');r(10,346,2,12,'#fff');
  return c}
function salaLive(g,t,door=0){g.drawImage(SALA,0,0);const q=rng(5);
  for(let i=0;i<22;i++){const x=q()*48,y=(q()*50+t*(6+q()*8))%49;R(g,81+x,100+y,1,1,'#fff')}
  R(g,104,100,2,50,'#7d4825');
  for(let i=0;i<18;i++){const y=234+q()*98,s=4+((y-214)/126)*28,x=36+(q()*2-1)*s;R(g,x,y,3,3,Math.floor(t*2.5+i)%4?['#ff4a4a','#ffd700','#4aa8ff','#ff8ce4'][i%4]:'#174a24')}
  for(let i=0;i<13;i++){const h=7+Math.abs(Math.sin(t*7+i*1.9))*12;R(g,99+i*2,350-h,2,h,'#e8622a');R(g,99+i*2,350-h*.6,2,h*.6,'#ffb52e');R(g,99+i*2,350-h*.25,2,h*.25,'#fff0a0')}
  R(g,97,348,30,4,'#5a3418');
  // porta
  R(g,168,270,42,82,'#9a6032');R(g,172,274,34,78,'#0d1430');
  if(door>0){for(let i=0;i<9;i++)R(g,173+(i*13)%32,276+((i*29+t*22)%72),1,1,'#fff');R(g,172,342,34,10,'#b8c8e8')}
  const dw=Math.max(5,34*(1-door*.85));R(g,172,274,dw,78,'#8a3030');R(g,174,280,dw-4,28,'#742626');R(g,174,314,dw-4,32,'#742626');if(door<.5)R(g,200,312,3,3,'#ffd700');
}
function sack(g,x,y){for(let i=0;i<26;i++){const w=i<5?8:12+Math.sin((i-5)/21*Math.PI)*8+i*.25;R(g,x-w/2-1,y-26+i,w+2,1,INK);R(g,x-w/2,y-26+i,w,1,i>21?'#8f1f28':'#c22e36')}R(g,x-5,y-22,10,3,'#ffd700');R(g,x-4,y-35,9,9,'#22131a');R(g,x-3,y-34,7,8,'#3a8ae8');R(g,x,y-34,1,8,'#fff')}
const [LC,LG]=mk(W,424);
function flush(cx,cy,z){O.imageSmoothingEnabled=false;if(!z||z===1)O.drawImage(LC,0,36,W,H,0,0,648,1152);else O.drawImage(LC,cx,cy,W/z,H/z,0,0,648,1152)}
function bars(p){const h=Math.round(28*outE(p));O.fillStyle='#08060e';O.fillRect(0,0,648,h*Z);O.fillRect(0,1152-h*Z,648,h*Z)}
function box(x,y,w,h,name,col,p,tx){const s=back(p);if(p<=0)return;const hh=Math.max(4,Math.round(h*Math.min(1.06,s))),yy=y+Math.round((h-hh)/2);
  const r=(a,b,c,d,k)=>{O.fillStyle=k;O.fillRect(a*Z,b*Z,c*Z,d*Z)};
  r(x+2,yy-2,w-4,hh+4,INK);r(x-2,yy+2,w+4,hh-4,INK);r(x,yy,w,hh,INK);r(x+2,yy,w-4,hh,'#fff6e2');r(x,yy+2,w,hh-4,'#fff6e2');
  if(tx!=null)for(let i=0;i<8;i++){r(tx-8+i-2,yy+hh+i,16-2*i+4>0?16-2*i+2:2,1,INK);r(tx-8+i,yy+hh-1+i,Math.max(1,14-2*i),1,'#fff6e2')}
  if(p>=1&&name){r(x+8,yy-10,name.length*6+12,15,INK);r(x+10,yy-8,name.length*6+8,11,col);text(name,x+14,yy-10,14,'#fff')}}
function shout(x,y,t,t0){const p=seg(t,t0,t0+.15);if(p<=0||t>t0+.75)return;const yy=y-back(p)*8;R(LG,x-3,yy-1,6,15,INK);R(LG,x-2,yy,4,8,'#ffd700');R(LG,x-2,yy+10,4,3,'#ffd700')}
const hop=(t,a,h=9,d=.36)=>{const p=seg(t,a,a+d);return p>0&&p<1?Math.sin(p*Math.PI)*h:0};
const sqz=(t,a,d=.36)=>{const p=seg(t,a-.1,a),q=seg(t,a+d,a+d+.16);return p>0&&p<1?3*Math.sin(p*Math.PI/2):q>0&&q<1?4*(1-q):0};

function styleA(t){
  const g=LG;const door=back(seg(t,1.5,1.78));const dark=(t>.95&&t<1.08)||(t>1.3&&t<2.55);
  salaLive(g,t,cl(door,0,1.1));
  const wk=seg(t,2.1,2.75),dx=192-26*io(wk);
  const gioShot=t>=6.1;
  const doc=()=>{const up=io(seg(t,3.05,3.4))*(1-io(seg(t,4.05,4.35)));
    actor(g,'doutor',dx,369,{t,walk:wk>0&&wk<1?wk*1.5:null,sil:t<2.0,mug:up<.05,mugUp:up>=.05,R:[13-7*up,10-15*up+(up>.95?Math.sin(t*20)*.5:0)],shut:up>.8,blink:blinkAt(t,[2.85,5.7]),open:talking(t,4.5,5.5),lean:0,nod:-Math.round(up*2)+(t>4.4&&t<4.6?1:0)})};
  if(t>1.55)doc();
  actor(g,'irma',30,371,{t,ph:1,jump:hop(t,2.0,8),squash:sqz(t,2.0),blink:blinkAt(t,[.5,2.7]),open:t>2&&t<2.4,lean:t<.95?Math.round(Math.sin(t*6)):0,L:t<.95?[-15,8+Math.sin(t*12)*3]:null,R:t<.95?[15,8-Math.sin(t*12)*3]:null});
  actor(g,'ze',68,372,{t,ph:2,jump:hop(t,.25,7,.3)+hop(t,.62,7,.3)+hop(t,1.95,13),squash:sqz(t,1.95),blink:blinkAt(t,[1.2,6.6]),open:(t>1.95&&t<2.4)||t<.9,R:[14,t<.9?-2:8]});
  sack(g,140,372);
  {const a=io(seg(t,6.45,6.7))*(1-io(seg(t,7.1,7.3)));
   actor(g,'gio',108,370,{t,jump:hop(t,2.05,8)+hop(t,7.3,5,.24),squash:sqz(t,2.05)+sqz(t,7.3,.24),blink:blinkAt(t,[.7,6.3,8.5]),open:talking(t,7.55,8.1)||(t>2.05&&t<2.4),handUp:a>.05,R:[14+3*Math.sin(a*3.1),14-31*a+(a>.95?Math.round(Math.sin(t*22)):0)],L:t>7.3?[-13,9]:null,nod:a>.95?Math.round(Math.sin(t*22)*.6):0,smile:t>7.2})}
  if(t<2.6){shout(30,302,t,2.0);shout(68,296,t,1.95);shout(108,294,t,2.05)}
  if(dark){g.fillStyle='rgba(10,8,40,.62)';g.fillRect(0,0,W,424);
    if(door>.2){g.globalAlpha=.32;for(let y=0;y<32;y++)R(g,172-y*3.4*door,352+y,34+y*3.6,1,'#a8c4ff');g.globalAlpha=1;
      g.save();g.beginPath();g.rect(168,268,44,116);g.clip();g.globalAlpha=1;R(g,177,274,29,78,'#4a64a8');R(g,177,342,29,10,'#b8c8e8');for(let i=0;i<9;i++)R(g,178+(i*13)%27,276+((i*29+t*22)%72),1,1,'#fff');g.restore();doc();}
    [[30,371],[68,372],[108,370]].forEach(()=>{});}
  if(t<2.75)flush(0,0,1);else if(!gioShot)flush(108,216,2);else flush(54,216,2);
  bars(seg(t,0,.45));
  if(t>=2.75&&!gioShot){
    if(t>3.45&&t<4.05){const p=back(seg(t,3.45,3.6));text('SLUUURP',150,150-p*14,20,'#ffd36b','center',INK)}
    box(14,112,188,52,'DOUTOR VARICOCELE','#7a1f2b',seg(t,4.3,4.5),118);typed(['Natal?','Só depois do meu café.'],t,4.5,24,24,117,21,INK)}
  if(gioShot){box(38,124,140,36,'GIO NOEL','#c0202b',seg(t,7.35,7.55),108);typed(['Lá vamos nós.'],t,7.55,22,50,132,22,INK)}
}
// B: quadrinho
function styleB(t){
  const r=(x,y,w,h,c)=>{O.fillStyle=c;O.fillRect(Math.round(x)*Z,Math.round(y)*Z,Math.round(w)*Z,Math.round(h)*Z)};
  r(0,0,W,H,'#f3e6cc');for(let y=0;y<H;y+=8)for(let x=(y/8)%2*4;x<W;x+=8)r(x,y,1,1,'#e2cfa8');
  const panel=(x,y,w,h,p,dir,draw)=>{if(p<=0)return;const off=Math.round((1-back(p))*(dir)*240);
    O.save();O.translate(off*Z,0);r(x+3,y+4,w,h,'#bfa77c');r(x,y,w,h,INK);O.beginPath();O.rect((x+3)*Z,(y+3)*Z,(w-6)*Z,(h-6)*Z);O.clip();O.imageSmoothingEnabled=false;draw(x+3,y+3,w-6,h-6);O.restore()};
  const rays=(x,y,w,h,a,b,rot)=>{r(x,y,w,h,a);O.fillStyle=b;const cx=(x+w/2)*Z,cy=(y+h/2)*Z;for(let i=0;i<12;i++){const q=i*Math.PI/6+rot;O.beginPath();O.moveTo(cx,cy);O.lineTo(cx+Math.cos(q)*900,cy+Math.sin(q)*900);O.lineTo(cx+Math.cos(q+.26)*900,cy+Math.sin(q+.26)*900);O.fill()}};
  const dots=(x,y,w,h,c)=>{for(let j=0;j<h;j+=5)for(let i=(j/5)%2*2.5;i<w;i+=5){const s=(j/h)*3;if(s>.6)r(x+i,y+j,s,s,c)}};
  const bust=(k,x,y,z,o)=>{const[c,g]=[TMP[0],TMP[1]];g.clearRect(0,0,48,48);g.drawImage(S[k],0,0);const save=HEAD[k];HEAD[k]=S0[k];face2(g,k,o);HEAD[k]=save;O.drawImage(c,Math.round(x)*Z,Math.round(y)*Z,48*z*Z,48*z*Z)};
  const balloon=(x,y,w,h,p,tx,ty,lines,size,t0)=>{if(p<=0)return;const s=Math.max(.05,back(p)),cx=x+w/2,cy=y+h/2;O.save();O.translate(cx*Z,cy*Z);O.scale(s,s);O.translate(-cx*Z,-cy*Z);
    [[INK,0],['#fff',2]].forEach(([c,i])=>{O.fillStyle=c;const X=(x+i)*Z,Y=(y+i)*Z,Q=(w-2*i)*Z,V=(h-2*i)*Z;O.beginPath();O.roundRect(X,Y,Q,V,(12-i)*Z);O.fill();O.beginPath();O.moveTo((cx-7+i)*Z,(y+h-4)*Z);O.lineTo((tx)*Z,(ty-i*2)*Z);O.lineTo((cx+7-i)*Z,(y+h-4)*Z);O.fill()});
    lines.forEach((l,i)=>text(l,cx,y+(h-lines.length*size)/2+i*size-1,size,INK,'center'));O.restore()};
  // 1: porta
  panel(8,10,200,112,seg(t,.15,.6),1,(x,y,w,h)=>{
    const pan=t*1.5;r(x,y,w,h,'#1b1636');dots(x,y+30,w,h-30,'#2a2350');
    r(x+w/2-34+pan,y+6,68,h,'#7d4825');r(x+w/2-29+pan,y+11,58,h,'#6f92dc');for(let i=0;i<16;i++)r(x+w/2-28+pan+(i*17)%56,y+11+((i*31+t*26)%95),2,2,'#fff');
    O.globalAlpha=.25;O.fillStyle='#a8c4ff';O.beginPath();O.moveTo((x+w/2-29+pan)*Z,(y+92)*Z);O.lineTo((x+w/2+29+pan)*Z,(y+92)*Z);O.lineTo((x+w-20)*Z,(y+h)*Z);O.lineTo((x+20)*Z,(y+h)*Z);O.fill();O.globalAlpha=1;
    const[c,g]=TMP;g.clearRect(0,0,48,48);g.drawImage(S.doutor,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#120c22';g.fillRect(0,0,48,48);g.globalCompositeOperation='source-over';
    if(Math.floor(t*4)%9){R(g,19,20,4,1,'#ff5a5a');R(g,28,20,4,1,'#ff5a5a')}
    O.drawImage(c,Math.round(x+w/2-48+pan)*Z,Math.round(y+12+3*(1-outE(seg(t,.6,1.2))))*Z,96*Z,96*Z);
  });
  if(t>.7&&t<9){const p=back(seg(t,.8,1));'CREC'.split('').forEach((l,i)=>text(l,24+i*13,28+(i%2)*4-6*(1-p),26*Math.max(.1,p),'#ffd36b','left',INK))}
  // 2: doutor
  panel(8,130,200,128,seg(t,2.2,2.65),-1,(x,y,w,h)=>{rays(x,y,w,h,'#7a1f2b','#93283a',t*.12);dots(x,y+40,w,h-40,'#5a1420');
    const sip=t>2.8&&t<3.5;bust('doutor',x+4,y+h-96+(sip?Math.round(Math.sin(t*22)):0)+4,2,{blink:blinkAt(t,[2.95,5.1]),shut:sip,open:talking(t,3.9,5)});
    for(let i=0;i<5;i++){const u=(t*.7+i/5)%1;O.globalAlpha=1-u;r(x+82+Math.sin(u*7+i)*4,y+h-28-u*34,3,3,'#fff');O.globalAlpha=1}});
  balloon(92,137,110,56,seg(t,3.8,4.0),92,214,['Natal?','Só depois do','meu café.'],17);
  // 3: gio
  panel(8,266,200,108,seg(t,5.5,5.95),1,(x,y,w,h)=>{rays(x,y,w,h,'#d9a441','#ecbf62',-t*.12);dots(x,y+30,w,h-30,'#c0202b');
    bust('gio',x+w-98,y+h-93+Math.round(3*(1-outE(seg(t,5.9,6.4))))-Math.round(hop(t,6.6,4,.25)),2,{blink:blinkAt(t,[6.2,8.3]),open:talking(t,6.9,7.6),smile:1});
    if(t>7.7&&t<8.2){const s=Math.sin(seg(t,7.7,8.2)*Math.PI)*8;r(x+w-36-s/2,y+44,s,2,'#fff');r(x+w-37,y+45-s/2,2,s,'#fff')}});
  balloon(18,278,94,38,seg(t,6.7,6.9),122,332,['Lá vamos nós.'],16);
}
const TMP=mk(48,48),S0={};
function face2(g,k,o){const h=S0[k]; if(!h){}; const a=HEAD[k];const x=0,y=0;
  const sk=(()=>{const d=S0.d[k];return d})();
  const E={gio:[[17,23,3,3],[29,23,3,3]],doutor:[[19,20,4,2],[28,20,4,2]]}[k];
  if(o.blink||o.shut)E.forEach(([a,b,w,h])=>{R(g,a,b,w,h,sk);R(g,a,b+h-1,w,1,INK)});
  if(o.open){const M={gio:[21,32,6,3],doutor:[21,30,7,3]}[k];R(g,...M,'#5a1c24');R(g,M[0]+1,M[1],M[2]-2,1,'#f4efe6')}}
// C: RPG, tudo em 108x192
let ROOM;
function room(){const[c,g]=mk(108,192);const r=(...a)=>R(g,...a);
  r(0,0,108,192,'#8a5a30');for(let y=52,k=0;y<192;y+=8,k++){r(0,y,108,1,'#74481f');for(let x=(k%2)*14;x<108;x+=28)r(x,y,1,8,'#74481f')}
  r(0,0,108,50,'#5c3048');for(let x=0;x<108;x+=8)r(x,0,4,44,'#68384f');r(0,43,108,2,'#9a6032');r(0,45,108,6,'#43202f');r(0,51,108,2,'#5e3a1a');
  for(let x=0;x<108;x++)r(x,17+Math.sin(x/6)*2,1,2,'#2a7a3e');for(let x=4;x<108;x+=10)r(x,19+Math.sin(x/6)*2,2,2,'#ff4a4a');
  r(46,22,20,29,'#9a6032');r(48,24,16,27,'#101a3c');
  r(74,24,24,17,'#9a6032');r(76,26,20,13,'#142250');r(85,26,1,13,'#9a6032');r(76,37,20,2,'#e8f0ff');
  r(26,84,58,38,'#7a1c2a');r(28,86,54,34,'#b03540');r(31,89,48,28,'#c8505a');for(let i=0;i<48;i+=6){r(31+i,89,2,2,'#e8c060');r(31+i,115,2,2,'#e8c060')}
  [[34,12,6],[42,14,9],[52,18,12]].forEach(([y0,h,hw])=>{for(let i=0;i<h;i++){const w=Math.round(2+hw*i/h);r(17-w,y0+i,w,1,'#2a7a3e');r(17,y0+i,w,1,'#1f6031')}});r(15,69,5,5,'#5a3418');r(16,30,3,4,'#ffd700');
  r(28,68,8,7,'#3a6ee8');r(31,68,2,7,'#fff');r(4,72,7,6,'#c22e36');r(7,72,1,6,'#ffd700');return c}
function chibi(g,k,x,y,{walk=null,t=0,ph=0,jump=0,blink=false}={}){x=Math.round(x);y=Math.round(y);const c=OUT[k];
  g.globalAlpha=.3;R(g,x-6,y-1,12,2,'#000');g.globalAlpha=1;y-=Math.round(jump);
  const s=walk==null?0:(Math.floor(walk*4)%4),a=s===1?1:0,b=s===3?1:0,by=walk==null?(Math.sin(t*3+ph)>0?1:0):(s%2);
  const r=(X,Y,w,h,C)=>R(g,x+X,y+Y,w,h,C);
  r(-5,-5-a,4,5,INK);r(1,-5-b,4,5,INK);r(-4,-5-a,3,3,c.leg);r(1,-5-b,3,3,c.leg);r(-4,-2-a,3,1,c.boot);r(1,-2-b,3,1,c.boot);
  y+=by-1;
  r(-6,-11,12,8,INK);r(-5,-10,10,6,c.t);r(-7,-10,2,5,INK);r(5,-10,2,5,INK);r(-6,-9,1,3,c.t);r(5,-9,1,3,c.t);r(-6,-6,1,1,c.sk);r(5,-6,1,1,c.sk);
  if(k==='gio'){r(-1,-10,2,6,c.tr);r(-5,-6,10,1,'#2a1a1c');r(-1,-6,2,1,'#e0b040')}if(k==='doutor'){r(-1,-10,2,2,c.sk);r(-3,-10,1,3,'#c5cad8');r(4,-9,5,5,INK);r(5,-8,3,3,'#8f2736');for(let i=0;i<2;i++){const u=(t*.9+i/2)%1;g.globalAlpha=1-u;r(6,-10-u*7,1,2,'#fff');g.globalAlpha=1}}
  if(k==='irma')r(-5,-5,10,1,c.d);
  r(-7,-22,14,12,INK);r(-6,-23,12,14,INK);r(-6,-20,12,9,c.sk);r(-5,-11,10,1,c.sk);
  if(k==='ze'||k==='irma'){r(-9,-18,3,4,INK);r(6,-18,3,4,INK);r(-8,-17,2,2,c.sk);r(6,-17,2,2,c.sk)}
  const hair={gio:'#3a2420',doutor:'#2a1a16',ze:'#4a3428',irma:'#8a5a34'}[k];
  if(k==='doutor'){r(-6,-23,12,5,hair);r(-6,-18,2,3,hair);r(4,-18,2,3,hair);r(-3,-22,4,1,'#4a3226');r(-4,-17,3,1,INK);r(1,-17,3,1,INK);r(-4,-12,8,1,'#c9957a')}
  if(k==='irma'){r(-7,-19,3,12,hair);r(4,-19,3,12,hair);r(-6,-20,12,2,hair)}if(k==='ze'){r(-6,-20,12,2,hair)}
  if(k==='gio'){r(-6,-18,1,2,hair);r(5,-18,1,2,hair);r(-7,-28,12,10,INK);r(-5,-26,10,5,'#d8352f');r(-3,-27,7,2,'#d8352f');r(-7,-22,14,4,'#f2ece2');r(3,-26,6,6,INK);r(4,-25,4,4,'#fff')}
  if(k==='ze'||k==='irma'){r(-7,-26,14,6,INK);r(-6,-25,12,4,'#3a9a50');r(-4,-28,8,3,INK);r(-3,-27,6,3,'#3a9a50');r(-6,-21,12,1,'#236b35');r(6,-26,3,3,'#ffd36b')}
  const ey=-16;if(blink){r(-4,ey+1,2,1,INK);r(2,ey+1,2,1,INK)}else{r(-4,ey,2,3,INK);r(2,ey,2,3,INK);r(-4,ey,1,1,'#fff');r(2,ey,1,1,'#fff')}
  if(k!=='doutor')r(-1,-12,2,1,'#b0544f');else r(-1,-12,3,1,'#8f4a44')}
const [CC,CG]=mk(108,192);
function styleC(t){const g=CG;g.drawImage(ROOM,0,0);
  const q=rng(9);for(let i=0;i<9;i++)R(g,8+q()*18,44+q()*24,2,2,Math.floor(t*2.5+i)%4?['#ff4a4a','#ffd700','#4aa8ff','#ff8ce4'][i%4]:'#174a24');
  for(let i=0;i<8;i++)R(g,76+(i*7)%20,26+((i*5+t*5)%11),1,1,'#fff');
  const o=back(seg(t,.7,.9));if(t<.7){R(g,48,24,16,27,'#8a3030');R(g,50,27,12,9,'#742626');R(g,50,39,12,10,'#742626');R(g,60,37,2,2,'#ffd700')}else{for(let i=0;i<7;i++)R(g,49+(i*5)%14,25+((i*9+t*12)%25),1,1,'#fff');R(g,48,24,3,27,'#8a3030');}
  const list=[];const w=seg(t,1,2.1);
  if(t>.95)list.push(['doutor',56,55+24*w,{walk:w<1?w*2.5:null,t,blink:blinkAt(t,[3.1])}]);
  list.push(['gio',56,112,{t,jump:hop(t,2.2,7,.3),blink:blinkAt(t,[.5,4.4])}],['ze',34,106,{t,ph:2,jump:hop(t,.2,5,.28)+hop(t,.55,5,.28)+hop(t,2.25,7,.3)}],['irma',80,108,{t,ph:1,jump:hop(t,2.3,6,.3),blink:blinkAt(t,[1.4])}]);
  list.sort((a,b)=>a[2]-b[2]).forEach(([k,x,y,p])=>chibi(g,k,x,y,p));
  [[56,2.2],[34,2.25],[80,2.3]].forEach(([x,a],i)=>{const p=seg(t,a,a+.12);if(p>0&&t<a+.7){const y=[80,74,76][i]-back(p)*4;R(g,x-2,y-1,4,9,INK);R(g,x-1,y,2,4,'#ffd700');R(g,x-1,y+5,2,2,'#ffd700')}});
  // retrato
  const p1=outE(seg(t,2.9,3.2))*(1-io(seg(t,5.7,5.9))),p2=outE(seg(t,5.95,6.25));
  g.globalAlpha=.45*Math.max(p1,p2);R(g,0,0,108,192,'#0a0820');g.globalAlpha=1;
  const port=(k,x,o)=>{const T=TMP[1];T.clearRect(0,0,48,48);T.drawImage(S[k],0,0);face2(T,k,o);g.drawImage(TMP[0],Math.round(x),95+(Math.sin(t*3)>0?1:0))};
  if(p1>0){port('doutor',108-52*p1,{blink:blinkAt(t,[3.1,5.2]),open:talking(t,3.3,4.7)});for(let i=0;i<4;i++){const u=(t*.7+i/4)%1;g.globalAlpha=(1-u)*p1;R(g,108-52*p1+38+Math.sin(u*7+i)*2,130-u*16,1,2,'#fff');g.globalAlpha=1}}
  if(p2>0)port('gio',-48+52*p2,{blink:blinkAt(t,[6.6,8.6]),open:talking(t,6.4,7.1)});
  O.imageSmoothingEnabled=false;O.drawImage(CC,0,0,648,1152);
  const r=(a,b,c,d,k)=>{O.fillStyle=k;O.fillRect(a*Z,b*Z,c*Z,d*Z)};
  const bx=seg(t,2.8,3.05);if(bx>0){const y=286+Math.round((1-outE(bx))*100);r(6,y,204,84,INK);r(8,y+2,200,80,'#f4efe6');r(12,y+6,192,72,INK);r(14,y+8,188,68,'#1d2a5a');
    const doc=t<5.9;const nm=doc?'DOUTOR VARICOCELE':'GIO NOEL';text(nm,22,y+12,16,'#ffd36b');
    if(doc)typed(['Natal?','Só depois do meu café.'],t,3.3,16,22,y+30,21,'#fff');else typed(['Lá vamos nós.'],t,6.4,18,22,y+30,21,'#fff');
    if((doc&&t>5)||(t>7.4))if(Math.floor(t*3)%2)for(let i=0;i<4;i++)r(193+i,y+71+i,8-2*i,1,'#ffd36b')}
  const f=1-seg(t,0,.35);if(f>0){O.globalAlpha=f;r(0,0,W,H,'#000');O.globalAlpha=1}
}
window.ready=load().then(()=>{SALA=sala();ROOM=room();S0.d={gio:px('gio',24,22),doutor:px('doutor',24,22)}});
window.frame=(s,t)=>{O.fillStyle='#000';O.fillRect(0,0,648,1152);({A:styleA,B:styleB,C:styleC})[s](t);return out.toDataURL('image/jpeg',.95)};
