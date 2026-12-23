// Lifelines rules engine. No drawing code here, so it can be tested on its own.
const NAMES={1:'Corvane',2:'Aldern',3:'Brask',4:'Sorrel',5:'Highmoor',6:'Kestrel',7:'Dunmere',8:'Marrow',9:'Vantry',10:'Fenwick',11:'Eastlock',12:'Ostrand',13:'Pell Gap',14:'Tessel',15:'Redoubt',16:'Millrace',17:'Coombe',18:'Larkhill',19:'Wexley',20:'Holt',21:'Ferris',22:'Harrow',23:'Quay',24:'Saltern',25:'Thornby'};
const EDGES='1-2 1-3 1-4 1-5 2-4 2-7 4-5 3-5 3-6 6-11 7-10 10-12 7-25 12-25 4-8 5-9 6-9 8-10 9-14 9-11 11-15 12-16 14-17 14-15 13-14 10-13 13-16 8-13 8-9 15-18 15-17 16-17 16-19 16-20 17-20 17-21 18-21 18-23 19-20 19-24 20-22 20-24 21-22 21-23 22-23 22-24'.split(' ').map(e=>e.split('-').map(Number));
const ADJ={};for(let i=1;i<=25;i++)ADJ[i]=[];for(const[a,b]of EDGES){ADJ[a].push(b);ADJ[b].push(a)}
const ek=(a,b)=>a<b?a+'-'+b:b+'-'+a;
const GOAL=9,LAST=9,ORDERS=3,CAP=10,PER=5,SRC={p:22,e:1},TYPES=['inf','arm','art','eng','rec'],UNIT={inf:'Infantry',arm:'Armor',art:'Artillery',eng:'Engineers',rec:'Recon'},PRICE={inf:1,arm:2,art:2,eng:1,rec:1};
const other=s=>s==='p'?'e':'p';
const DIST={};for(const g of[9,22,1]){DIST[g]={[g]:0};const q=[g];while(q.length){const x=q.shift();for(const y of ADJ[x])if(!(y in DIST[g])){DIST[g][y]=DIST[g][x]+1;q.push(y)}}}
// A region holds one group: any mix of unit types, up to CAP strength in all.
const SETUP={p:{15:{inf:5},16:{inf:5},17:{art:3},18:{arm:6},20:{arm:4},19:{inf:3},22:{eng:2},21:{rec:1}},
 e:{1:{inf:4},9:{inf:4},14:{inf:3},13:{inf:3},12:{arm:4},11:{inf:3},5:{arm:5},10:{art:2}}};
// Standard softens four enemy groups; Hard uses SETUP as written.
const SOFT={5:{arm:3},12:{arm:3},13:{inf:2},14:{inf:2}};
function newGame(hard){
  const s={v:2,turn:1,side:'p',orders:ORDERS,own:{},forts:{1:1,15:1},mines:{'11-15':1,'12-16':1,'14-17':1},a:{},pool:{p:0,e:0},carry:{p:0,e:0},over:null,hard:!!hard};
  for(let i=1;i<=25;i++)s.own[i]=i>=15&&i<=24?'p':'e';
  for(const k of['p','e'])for(const r in SETUP[k])s.a[r]={s:k,u:{...((!hard&&SOFT[r])||SETUP[k][r])},tr:false,seen:k==='p',done:{},fed:false};
  income(s);return s}
const clone=s=>({...s,own:{...s.own},forts:{...s.forts},mines:{...s.mines},pool:{...s.pool},carry:{...s.carry},a:Object.fromEntries(Object.entries(s.a).map(([k,v])=>[k,{...v,u:{...v.u},done:{...v.done}}]))});
function supplied(s,k){const out=new Set();if(s.own[SRC[k]]!==k)return out;const q=[SRC[k]];out.add(SRC[k]);while(q.length)for(const y of ADJ[q.pop()])if(s.own[y]===k&&!out.has(y)){out.add(y);q.push(y)}return out}
const kinds=u=>TYPES.filter(t=>u[t]>0),total=u=>TYPES.reduce((n,t)=>n+(u[t]||0),0);
// combined arms: +1 for each fighting type (infantry, armor, artillery) beyond the first
const mix=u=>Math.max(0,['inf','arm','art'].filter(t=>u[t]>0).length-1);
const frail=u=>!u.inf&&!u.arm&&!u.eng;
const part=(u,types)=>Object.fromEntries(types.map(t=>[t,u[t]||0]));
function atk(s,from,to,types){const u=part(s.a[from].u,types||kinds(s.a[from].u));return total(u)+mix(u)-(s.forts[to]&&kinds(u).every(t=>t==='arm')?1:0)}
function hold(u,on){return on?(frail(u)?1:total(u)+mix(u)):Math.ceil((frail(u)?1:total(u))/2)}
function def(s,r,sup){const a=s.a[r];return hold(a.u,(sup||supplied(s,a.s)).has(+r))+(s.forts[r]?2:0)+(a.tr?1:0)}
// each side adds 0, 1 or 2; the higher total wins; ties go to the defender
const odds=d=>d>=3?1:d===2?8/9:d===1?6/9:d===0?3/9:d===-1?1/9:0;
const fresh=a=>kinds(a.u).filter(t=>!a.done[t]);
// legal orders for the chosen unit types in a region
function actions(s,from,types,sup){
  from=+from;const a=s.a[from],out=[];if(!a||a.s!==s.side||s.orders<1||s.over)return out;
  const can=fresh(a);if(!can.length)return out;
  if(!a.tr)out.push({t:'dig',from,to:from,cost:1});
  if(!(sup||supplied(s,a.s)).has(from))return out; // cut off: dig in, nothing else
  types=(types||can).filter(t=>can.includes(t));if(!types.length)return out;
  const u=part(a.u,types),onlyArm=types.every(t=>t==='arm'),onlyArt=types.every(t=>t==='art'),onlyRec=types.every(t=>t==='rec'),best={};
  const add=(to,path)=>{let cost=1;if(!u.eng)for(let i=1;i<path.length;i++)if(s.mines[ek(path[i-1],path[i])])cost=2;
    const d=s.a[to];let t;
    if(s.own[to]===a.s){if(d&&total(d.u)+total(u)>CAP)return;t=d?'join':'move'}
    else if(d){if(onlyRec)return;if(onlyArt){if(path.length>2)return;t='bomb';cost=1}else t='attack'}
    else{if(onlyRec)return;t='take'}
    if(cost>s.orders)return;
    if(!best[to]||best[to].cost>cost)best[to]={t,from,to,cost,path,types}};
  for(const x of ADJ[from]){add(x,[from,x]);if(onlyArm&&s.own[x]===a.s)for(const y of ADJ[x])if(y!==from)add(y,[from,x,y])}
  out.push(...Object.values(best));
  if(can.includes('eng')&&!s.forts[from])out.push({t:'fort',from,to:from,cost:1});
  if(can.includes('rec'))out.push({t:'scout',from,to:from,cost:1});
  return out}
function allActions(s){const sup=supplied(s,s.side),out=[];for(const r in s.a){const a=s.a[r];if(a.s!==s.side)continue;const f=fresh(a);if(!f.length)continue;
  for(let m=1;m<1<<f.length;m++){const ty=f.filter((_,i)=>m>>i&1);for(const x of actions(s,r,ty,sup))if(x.types||m===1)out.push(x)}}return out}
function capture(s,r,k){if(s.own[r]!==k){s.own[r]=k;delete s.forts[r]}}
function lose(u,n){let left=n;while(left>0&&total(u)>0){const t=kinds(u).sort((x,y)=>u[y]-u[x]||PRICE[x]-PRICE[y])[0];u[t]--;left--}for(const t of TYPES)if(!u[t])delete u[t]}
const third=u=>Math.max(2,Math.ceil(total(u)/3));
function retreatTo(s,r,k,n){const sup=supplied(s,k);return ADJ[r].filter(x=>s.own[x]===k&&sup.has(x)&&(!s.a[x]||total(s.a[x].u)+n<=CAP)).sort((x,y)=>(s.a[x]?1:0)-(s.a[y]?1:0)||DIST[SRC[k]][x]-DIST[SRC[k]][y])[0]}
function put(s,r,k,u,done,seen){const d=s.a[r];if(d){for(const t in u){d.u[t]=(d.u[t]||0)+u[t];if(done)d.done[t]=true}d.seen=d.seen||seen}
  else s.a[r]={s:k,u,tr:false,seen,done:done?Object.fromEntries(Object.keys(u).map(t=>[t,true])):{},fed:false}}
function split(s,from,types){const a=s.a[from],u={};for(const t of types)if(a.u[t]){u[t]=a.u[t];delete a.u[t]}if(!kinds(a.u).length)delete s.a[from];return u}
// force: undefined rolls dice; 'win'/'loss' picks an outcome (used by the computer to weigh options)
function apply(s,act,force,rng=Math.random){
  const a=s.a[act.from],k=a.s,ev={...act,side:k,u:part(a.u,act.types||kinds(a.u))};s.orders-=act.cost;
  const path=act.path||[];if(act.types&&act.types.includes('eng'))for(let i=1;i<path.length;i++){const m=ek(path[i-1],path[i]);if(s.mines[m]){delete s.mines[m];ev.cleared=true}}
  if(act.t==='dig'){a.tr=true;for(const t of kinds(a.u))a.done[t]=true}
  else if(act.t==='fort'){s.forts[act.from]=1;a.done.eng=true}
  else if(act.t==='scout'){a.done.rec=true;ev.found=[];const seen=new Set(ADJ[act.from]);for(const x of ADJ[act.from])for(const y of ADJ[x])seen.add(y);for(const r of seen){const d=s.a[r];if(d&&d.s!==k&&!d.seen){d.seen=true;ev.found.push(r)}}}
  else if(act.t==='bomb'){a.done.art=true;const d=s.a[act.to],h=force?(force==='win'?2:1):(rng()<.5?2:1);ev.hit=Math.min(h,total(d.u)-1);lose(d.u,ev.hit);d.seen=true}
  else if(act.t==='attack'){
    const d=s.a[act.to],cut=!supplied(s,d.s).has(+act.to),A=atk(s,act.from,act.to,act.types),D=def(s,act.to);let ra,rd,win;
    if(force)win=force==='win';else{ra=Math.floor(rng()*3);rd=Math.floor(rng()*3);win=A+ra>D+rd}
    Object.assign(ev,{A,D,ra,rd,win,cut,dn:total(d.u)});d.seen=true;a.seen=true;const u=split(s,act.from,act.types);
    if(win){delete s.a[act.to];const ds=d.s;capture(s,act.to,k);if(total(u)>1)lose(u,1);put(s,act.to,k,u,true,true);
      ev.lossD=Math.min(total(d.u),third(d.u));lose(d.u,ev.lossD);const n=total(d.u),back=n>0?retreatTo(s,act.to,ds,n):0;if(back){put(s,back,ds,d.u,false,true);ev.back=back}else ev.gone=n>0?'trapped':'losses'}
    else{ev.lossA=Math.min(total(u),third(u));lose(u,ev.lossA);if(total(d.u)>1)lose(d.u,1);if(total(u))put(s,act.from,k,u,true,true);else ev.lost=true}}
  else{const seen=a.seen,u=split(s,act.from,act.types);if(act.t==='take')capture(s,act.to,k);put(s,act.to,k,u,true,seen)}
  if(s.own[SRC.p]==='e')s.over={win:false,why:'source'};if(s.own[SRC.e]==='p')s.over={win:true,why:'source'};
  return ev}
// ---- reinforcements: every PER supplied regions give 1 a turn; the remainder carries over
function income(s){const k=s.side,c=s.carry[k]+supplied(s,k).size,n=Math.floor(c/PER);s.carry[k]=c%PER;s.pool[k]+=n;return n}
function feeds(s,r,sup){r=+r;const k=s.side,a=s.a[r];if(s.over||s.own[r]!==k||!(sup||supplied(s,k)).has(r))return[];
  const src=r===SRC[k];if(a?(a.fed||total(a.u)>=CAP):!src)return[];return(src?TYPES:kinds(a.u)).filter(t=>PRICE[t]<=s.pool[k])}
function feed(s,r,t){const k=s.side;s.pool[k]-=PRICE[t];if(s.a[r])s.a[r].u[t]=(s.a[r].u[t]||0)+1;else s.a[r]={s:k,u:{[t]:1},tr:false,seen:k==='p',done:{},fed:false};s.a[r].fed=true}
function endTurn(s){for(const r in s.a){s.a[r].done={};s.a[r].fed=false}
  if(s.side==='p')s.side='e';else{if(s.turn>=LAST&&!s.over)s.over={win:s.own[GOAL]==='p',why:'time'};else s.turn++;s.side='p'}s.orders=ORDERS;if(!s.over)income(s)}
// ---- computer player: looks at every legal order, scores the likely result, takes the best
const VAL={inf:1,arm:1.3,art:1.35,eng:.95,rec:.8};
function score(s,k){
  if(s.over)return(s.over.win===(k==='p'))?500:-500;
  const sup={p:supplied(s,'p'),e:supplied(s,'e')};let v=0;
  for(const r in s.a){const a=s.a[r],sg=a.s===k?1:-1,on=sup[a.s].has(+r),n=total(a.u);let w=0;for(const t in a.u)w+=a.u[t]*VAL[t];
    v+=sg*(w+.5+mix(a.u)*.6)*(on?1:.5);v-=sg*(frail(a.u)||kinds(a.u).every(t=>t==='eng')?.05:.1+.03*n)*DIST[9][r];if(a.tr)v+=sg*.35;
    let worst=0;const D=def(s,r,sup[a.s]);for(const x of ADJ[r]){const b=s.a[x];if(b&&b.s!==a.s&&sup[b.s].has(x)&&!frail(b.u))worst=Math.max(worst,odds(atk(s,x,+r)-D))}
    v-=sg*worst*(2+(on?.45:1)*n)*(a.s===k?.55:.22)}
  for(let i=1;i<=25;i++){const o=s.own[i],sg=o===k?1:-1;v+=sg*(sup[o].has(i)?.4:-.1);if(s.forts[i])v+=sg*.5}
  v+=(s.pool[k]-s.pool[other(k)])*.7;
  const g=s.own[GOAL]===k?1:-1;v+=g*(5+s.turn*1.1);if(!s.a[GOAL])v-=g*3;
  for(const q of['p','e'])if(!s.a[SRC[q]])for(const x of ADJ[SRC[q]]){const b=s.a[x];if(b&&b.s!==q&&sup[b.s].has(x)&&kinds(b.u).some(t=>t!=='rec'))v-=(q===k?1:-1)*40}
  return v}
function expected(s,act,k){const run=f=>{const c=clone(s);apply(c,act,f);return score(c,k)};
  if(act.t==='attack'){const p=odds(atk(s,act.from,act.to,act.types)-def(s,act.to));return(p?p*run('win'):0)+(p<1?(1-p)*run('loss'):0)}
  if(act.t==='bomb')return(run('win')+run('loss'))/2;return run()}
function choose(s,noise=0,rng=Math.random){const k=s.side,base=score(s,k);let best=null,bv=base+.05;for(const act of allActions(s)){if(act.t==='scout')continue;const v=base+(expected(s,act,k)-base)/act.cost+rng()*noise;if(v>bv){bv=v;best=act}}return best}
function autoFeed(s){let n=0;for(;;){const sup=supplied(s,s.side);let b=null,bv=-1e9;for(const r of sup)for(const t of feeds(s,r,sup)){const c=clone(s);feed(c,r,t);const v=score(c,s.side);if(v>bv){bv=v;b=[r,t]}}if(!b)return n;feed(s,...b);n++}}
if(typeof module!=='undefined')module.exports={NAMES,ADJ,EDGES,SETUP,SOFT,newGame,clone,supplied,total,kinds,mix,atk,def,odds,fresh,actions,allActions,apply,income,feeds,feed,autoFeed,endTurn,choose,expected,score,GOAL,SRC,LAST,CAP};
