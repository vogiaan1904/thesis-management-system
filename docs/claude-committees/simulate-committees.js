// Simulates committee generation with the REAL service and reviewer matcher on
// synthetic theses and the 23 seeded instructors. Read-only, needs no database.
// Run from server/:  node ../docs/claude-committees/simulate-committees.js
// Variants patch the service source in memory by exact text match, so they stop
// with "no match" once the generator is changed. Then keep only `current`.
const path=require('path'),fs=require('fs'),Module=require('module');
const R=process.cwd(); const req=Module.createRequire(R+'/package.json');
req('ts-node').register({transpileOnly:true,project:R+'/tsconfig.json'}); req('reflect-metadata');
const ts=req('typescript');
const svcPath=R+'/src/modules/defense-councils/defense-councils.service.ts';
const src=fs.readFileSync(svcPath,'utf8');
function load(edits){let s=src;for(const[a,b]of edits){if(s.split(a).length<2)throw Error('no match '+a);s=s.split(a).join(b);}
 const js=ts.transpileModule(s,{compilerOptions:{module:1,target:8,experimentalDecorators:true,emitDecoratorMetadata:true,esModuleInterop:false}}).outputText;
 const m=new Module(svcPath+'.v.js');m.filename=svcPath;m.paths=Module._nodeModulePaths(path.dirname(svcPath));m._compile(js,svcPath);return m.exports.DefenseCouncilsService;}
const {DOMAIN_TAXONOMY}=req(R+'/src/infra/reference-data/reference-data.ts');
const {computeDomainMatchScore:cds}=req(R+'/src/common/utils/domain-scoring.util.ts');
const {matchReviewers}=req(R+'/src/modules/thesis-reviewers/reviewer-matching.util.ts');
const d2g=new Map();DOMAIN_TAXONOMY.forEach(g=>g.domains.forEach(d=>{if(!d2g.has(d))d2g.set(d,new Set());d2g.get(d).add(g.group)}));
const seed=fs.readFileSync(R+'/prisma/seed.ts','utf8');const inst={};
for(const m of seed.matchAll(/instructorId: inst(\d+)\.id,\s*domainId: domains\['([^']+)'\]/g))(inst['i'+m[1]]??=new Set()).add(m[2]);
const ids=Object.keys(inst);
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function period(seedN,N,tagged){const r=rng(seedN);const w=ids.map(()=>0.3+r()*r()*3);const W=w.reduce((a,b)=>a+b);
 const th=[];for(let k=0;k<N;k++){let x=r()*W,i=0;while((x-=w[i])>0&&i<ids.length-1)i++;const sup=ids[i];const ds=[...inst[sup]].sort(()=>r()-.5).slice(0,2);
  th.push({id:'t'+k,thesisTitle:'T'+k,instructorId:sup,studentName:'s',trueDomains:new Set(ds),domains:(tagged?ds:[]).map(d=>({domainId:d})),instructor:{id:sup,fullName:sup,instructorDomains:[...inst[sup]].map(d=>({domainId:d}))}});}
 const src=t=>t.domains.length?new Set(t.domains.map(d=>d.domainId)):inst[t.instructorId];
 const edges=[];for(const t of th)for(const i of ids)if(i!==t.instructorId)edges.push({thesisId:t.id,reviewerId:i,tieredScore:cds(src(t),inst[i],d2g).tieredScore});
 const cap=Math.ceil(N/ids.length)+2;
 const a=matchReviewers({thesisIds:th.map(t=>t.id),reviewers:ids.map(i=>({reviewerId:i,remainingCapacity:cap,existingWorkload:0})),edges,domainWeight:3,balanceWeight:1}).assignments;
 th.forEach(t=>{const v=a.get(t.id);t.reviewer={reviewerId:v,reviewer:{id:v,fullName:v}}});return th;}
const gm=[...d2g].flatMap(([d,g])=>[...g].map(x=>({domainId:d,groupId:x})));
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;
async function run(Svc,N,tagged,runs=100,max=8,size=5){const M={};const add=(k,v)=>(M[k]??=[]).push(v);let fail=0;
 for(let s=1;s<=runs;s++){const th=period(s*7919,N,tagged);
  const prisma={thesis:{findMany:async()=>th},user:{findMany:async()=>ids.map(i=>({id:i,fullName:i,email:i,academicTitle:'TS.',instructorDomains:[...inst[i]].map(d=>({domainId:d,domain:{id:d,name:d}})),councilMemberships:[]}))},domainGroupMember:{findMany:async()=>gm}};
  const svc=new Svc(prisma,{emit(){}});svc.getGenerationOverview=async()=>({canGenerate:true,canApply:true,blockingReasons:[]});
  let out;try{out=(await svc.generateDraftCouncils({periodId:'p',maxThesesPerCouncil:max,councilSize:size,chairCandidates:ids.slice(0,10).map(userId=>({userId}))})).councils}catch(e){fail++;if(fail==1)console.error(e.message.slice(0,200));continue}
  const T=new Map(th.map(t=>[t.id,t]));const load={};
  add('committees',out.length);let recipAll=0,recipIn=0;
  for(let i=0;i<th.length;i++)for(let j=i+1;j<th.length;j++)if(th[i].instructorId===th[j].reviewer.reviewerId&&th[j].instructorId===th[i].reviewer.reviewerId)recipAll++;
  for(const c of out){const ts_=c.theses.map(t=>T.get(t.id));const mem=c.members.map(m=>m.userId);mem.forEach(m=>load[m]=(load[m]||0)+1);
   add('size',mem.length);add('theses',ts_.length);const sups=new Set(ts_.map(t=>t.instructorId));
   let rc=0;for(let i=0;i<ts_.length;i++)for(let j=i+1;j<ts_.length;j++)if(ts_[i].instructorId===ts_[j].reviewer.reviewerId&&ts_[j].instructorId===ts_[i].reviewer.reviewerId)rc++;
   recipIn+=rc;add('%committees with A<->B cross review',rc?100:0);
   add('%members who supervise a thesis in own committee',100*mem.filter(m=>sups.has(m)).length/mem.length);
   add('%committees majority supervisors',mem.filter(m=>sups.has(m)).length>mem.length/2?100:0);
   add('topic groups per committee',new Set(ts_.flatMap(t=>[...t.trueDomains].flatMap(d=>[...d2g.get(d)]))).size);
   for(const t of ts_){const ind=mem.filter(m=>m!==t.instructorId&&m!==t.reviewer.reviewerId);
    const sc=ind.map(m=>cds(t.trueDomains,inst[m],d2g));
    add('%theses supervisor seated',mem.includes(t.instructorId)?100:0);
    add('%theses no other member with exact topic',sc.some(x=>x.exactCount>0)?0:100);
    add('%theses no other member even related',sc.some(x=>x.tieredScore>0)?0:100);}}
  add('recip pairs/period',recipAll);if(recipAll)add('%recip pairs put in same committee',100*recipIn/recipAll);
  add('max committees per instructor',Math.max(...Object.values(load)));add('instructors seated',Object.keys(load).length);add('%seated in 2+ committees',100*Object.values(load).filter(x=>x>1).length/Object.keys(load).length);}
 const o={};for(const k in M)o[k]=+avg(M[k]).toFixed(1);o.fail=fail;return o;}

const gate=['if (score > bestScore) {',`if (score > bestScore && findChairAssignment(clusters.filter((_, k) => k !== j).map((c) => { const m = c === clusters[i] ? { reviewerIds: combinedReviewers, theses: [...c.theses, ...clusters[j].theses] } : c; return { supervisorIds: new Set(m.theses.map((t) => t.instructorId)), mandatoryReviewerIds: m.reviewerIds, hasRoomForExternalChair: m.reviewerIds.size < councilSize }; }), chairCandidates).feasible) {`];
(async()=>{const V={current:[],gated:[gate],gatedNoCross:[gate,['score += 2;','score += 0;']],gatedPenalty:[gate,['score += 2;','score -= 4;']]};
for(const [N,tag] of [[40,true],[80,true]]){const t={};for(const v in V)t[v]=await run(load(V[v]),N,tag);console.log('\nN='+N);console.log(['metric',...Object.keys(V)].join(' | '));Object.keys(t.current).forEach(k=>console.log([k,...Object.keys(V).map(v=>t[v][k])].join(' | ')));}})();
