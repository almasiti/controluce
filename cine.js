/* Filmati che seguono lo scorrimento. I fotogrammi sono un video compresso (uno intero ogni 4, oppure ogni 8: lo dice 'g'). A ogni passo si apre solo il fotogramma che serve
   e si disegna direttamente dalla scheda video, senza tenerne altri in memoria. Se il computer non ce la fa si passa alla versione leggera;
   se il browser non sa aprire i video un fotogramma alla volta la pagina usa le immagini singole. */
{const CODEC=[['h264','avc1.640028'],['vp9','vp09.00.40.08']],nav=navigator;
/* 'stretto': su telefono si preferisce il vp9 (pesa la meta') se lo apre la scheda video */
/* 'grande': fotogrammi piu' alti del Full HD, serve un livello piu' alto */
const scelti={},codec=(st,gr)=>scelti[st+'|'+gr]||=(async()=>{if(!self.VideoDecoder)return null;
 for(const acc of['prefer-hardware','no-preference'])for(const[n,c]of st&&acc==='prefer-hardware'?[CODEC[1],CODEC[0]]:CODEC){const cfg={codec:gr?c.replace('640028','640032').replace('00.40','00.50'):c,codedWidth:1920,codedHeight:gr?1622:1080,hardwareAcceleration:acc,optimizeForLatency:true};try{if((await VideoDecoder.isConfigSupported(cfg)).supported)return[n,cfg]}catch{}}return null})();
const debole=(nav.deviceMemory||8)<=2||(nav.hardwareConcurrency||4)<=2||!!nav.connection?.saveData;let lento=debole,cadute=0,quando=0;
/* cine(quanti fotogrammi, passo tra i fotogrammi in unita' della pagina, {pronto, anello}) */
self.cine=(N,passo,{pronto,anello})=>{let G=8,url,dec,F=null,B=null,gen=0,ora=0,fatto=-1,chiesti=new Map,vista=null,vn=-1,ritardi=[],errori=0,rotto=false,leggero=lento,cfg,sp=0,ferme={};
 const chiudi=()=>{clearTimeout(sp);chiesti.clear();fatto=-1;try{dec&&dec.state!=='closed'&&dec.close()}catch{}dec=null};
 const fallito=()=>{if(rotto)return;rotto=true;gen++;chiudi();vista?.close();vista=null;vn=-1;url.senza()};
 const nuovo=()=>{const g=gen,d=dec=new VideoDecoder({output:f=>{const i=f.timestamp,t=chiesti.get(i);if(g!==gen||d!==dec)return f.close();if(t===undefined)return f.close();chiesti.delete(i);
   /* quelli superati da uno piu' recente non servono */
   for(const k of chiesti.keys()){if(chiesti.get(k)<t)chiesti.delete(k)}vista?.close();vista=f;vn=i;ritardo(performance.now()-t);pronto()},
  error:()=>{if(g!==gen||d!==dec)return;if(++errori>4)return fallito();dec=null;chiudi();setTimeout(()=>{if(g===gen){nuovo();cura()}},60)}});dec.configure(cfg)};
 const ritardo=t=>{if(t>700||document.hidden)return;ritardi.push(t);if(ritardi.length<24)return;const o=ritardi.sort((a,b)=>a-b)[15];ritardi=[];if(o>90&&!leggero){leggero=lento=true;cadute++;quando=performance.now();carica()}};
 const cura=()=>{if(!dec||dec.state!=='configured'||!F||ora===vn&&!chiesti.size||fatto===ora||dec.decodeQueueSize>6||chiesti.size>3||F[ora+1]>B.n)return;
  /* se il computer resta indietro mentre si scorre in fretta si aprono solo i fotogrammi interi: un'apertura invece di otto, e il movimento non si ferma. Da fermi arriva quello esatto */
  let m=ora;if(chiesti.size&&Math.abs(ora-vn)>3&&performance.now()-chiesti.values().next().value>26){m=Math.min(N-1-(N-1)%G,Math.round(ora/G)*G);if(m===fatto||F[m+1]>B.n)return}
  let a=m-m%G;if(fatto>=a&&fatto<m)a=fatto+1;for(let i=a;i<=m;i++)dec.decode(new EncodedVideoChunk({type:i%G?'delta':'key',timestamp:i,data:B.d.subarray(F[i],F[i+1])}));fatto=m;chiesti.set(m,performance.now());
  /* qualche decodificatore trattiene l'ultimo fotogramma: se non arriva, lo si fa uscire */
  clearTimeout(sp);const g=gen;sp=setTimeout(()=>{if(g===gen&&dec&&chiesti.size){fatto=-1;dec.flush().then(()=>{if(g===gen)cura()},()=>{})}},140)};
 const carica=async()=>{const g=++gen;chiudi();F=null;B=null;ritardi=[];const x=await codec(!!url.stretto,!!url.grande);if(g!==gen)return;if(!x)return fallito();cfg=x[1];
  if(leggero&&url.ferme)for(const[i,u]of Object.entries(url.ferme)){const m=new Image;m.src=u;m.decode().then(()=>{if(g===gen){ferme[i]=m;pronto()}},()=>{})}
  try{const r=await fetch(`${url.video}${leggero?'-s':''}.${x[0]}.bin`);if(!r.ok)throw 0;if(g!==gen)return;const R=r.body.getReader();B={d:new Uint8Array(+r.headers.get('content-length')||1<<21),n:0};nuovo();
   for(;;){const{done,value}=await R.read();if(g!==gen){R.cancel();return}if(done)break;if(B.n+value.length>B.d.length){const y=new Uint8Array(Math.max(B.d.length*2,B.n+value.length));y.set(B.d.subarray(0,B.n));B.d=y}B.d.set(value,B.n);B.n+=value.length;
    if(!F&&B.n>4*N+4){const h=new DataView(B.d.buffer);if(h.getUint32(0,true)!==N)throw 0;const f=[4*N+4];for(let i=0;i<N;i++)f.push(f[i]+h.getUint32(4+4*i,true));F=f}cura()}pronto()}catch{if(g===gen)fallito()}};
 return{get leggero(){return leggero},
  /* il computer era occupato, ma forse solo per un momento: da fermi si riprova una volta con la versione piena */
  riposo(){if(leggero&&!debole&&cadute<2&&performance.now()-quando>12e3){leggero=lento=false;quando=performance.now();carica()}},carica(u){url=u;G=u.g||8;rotto=false;errori=0;ferme={};vista?.close();vista=null;vn=-1;carica()},libera(){gen++;chiudi();F=B=null;vista?.close();vista=null;vn=-1},pronta:()=>!!vista||!!F&&B.n>=F[N],
  /* t in unita' della pagina; torna [fotogramma, immagine]: quello chiesto se e' aperto, altrimenti l'ultimo mostrato. arrivato() dice se e' quello giusto */
  vicino(t){const n=Math.round(t/passo);ora=anello?(n%N+N)%N:Math.min(N-1,Math.max(0,n));cura();if(ferme[ora])return[ora+.5,ferme[ora]];return[vn,vista]},arrivato:()=>vn===ora}}}
