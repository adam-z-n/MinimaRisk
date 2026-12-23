const E=require('../prototype/engine.js');
function check(s,ev){for(const r in s.a){const a=s.a[r],n=E.total(a.u);if(n<1||n>E.CAP||s.own[r]!==a.s||Object.values(a.u).some(x=>!(x>0)))throw Error('bad '+JSON.stringify([ev,a]))}if(s.orders<0||s.pool.p<0||s.pool.e<0)throw Error('neg')}
// two test players: 'greedy' and 'planner' (looks ahead by playing out turns)
function smart(s,rng,R=5){const base=E.score(s,'p');const top=E.allActions(s).filter(a=>a.t!=='scout').map(a=>[(E.expected(s,a,'p')-base)/a.cost,a]).sort((a,b)=>b[0]-a[0]).slice(0,6).map(x=>x[1]);top.push(null);let bv=-1e9,b=null;
 for(const a of top){let v=0;for(let i=0;i<R;i++){const x=E.clone(s);if(a)E.apply(x,a,undefined,rng);else{E.endTurn(x);E.autoFeed(x)}const stop=Math.min(E.LAST+1,s.turn+2);let g=0;while(!x.over&&x.turn<stop&&g++<40){const q=x.orders>0?E.choose(x,.5,rng):null;if(q)E.apply(x,q,undefined,rng);else{E.endTurn(x);if(!x.over)E.autoFeed(x)}}v+=Math.max(-70,Math.min(70,E.score(x,'p')))}if(v>bv){bv=v;b=a}}return b}
let HARD=true;
function game(kind,noise,mut,rng){const s=E.newGame(HARD);mut&&mut(s);E.autoFeed(s);const st={cut:0,cutKill:0,fed:0};let z=0;
 while(!s.over&&z++<500){const a=s.orders<1?null:s.side==='p'&&kind==='planner'?smart(s,rng):E.choose(s,s.side==='p'?noise:.3,rng);
  if(a){const ev=E.apply(s,a,undefined,rng);check(s,ev);if(ev.t==='attack'&&ev.win&&ev.cut)st.cutKill++}else{E.endTurn(s);if(!s.over)st.fed+=E.autoFeed(s);const p=E.supplied(s,'p'),e=E.supplied(s,'e');for(const r in s.a)if(!(s.a[r].s==='p'?p:e).has(+r))st.cut++;check(s)}}
 return{...st,win:s.over.win,why:s.over.why}}
function batch(kind,n,noise,mut,seed=5){let q=seed;const rng=()=>{q=(q*1664525+1013904223)>>>0;return q/4294967296};const g=[];for(let i=0;i<n;i++)g.push(game(kind,noise,mut,rng));const av=f=>(g.reduce((a,x)=>a+f(x),0)/n).toFixed(1);
 return`win ${g.filter(x=>x.win).length}/${n} (Corvane ${g.filter(x=>x.win&&x.why==='source').length}), lost Harrow ${g.filter(x=>!x.win&&x.why==='source').length}, cut ${av(x=>x.cut)}, cut groups destroyed ${av(x=>x.cutKill)}, reinforced ${av(x=>x.fed)}`}
module.exports=batch;
// usage: node tools/simulate.js [planner games per level, default 6]
if(require.main===module)for(HARD of[false,true]){
  console.log(HARD?'\nHard':'Standard');
  console.log('  one order ahead:',batch('greedy',100,.3));
  console.log('  careless:       ',batch('greedy',100,4));
  console.log('  plans ahead:    ',batch('planner',+process.argv[2]||6,.3))}
