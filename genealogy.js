"use strict";
/* Mesin silsilah NasabKu: fungsi murni, tanpa tampilan. Dipakai aplikasi dan pengujian. */
(function(root){
function Genealogy(data,opt){
  opt=opt||{};const pend=!!opt.pending;
  const P=new Map();data.persons.forEach(p=>{if(pend||opt.all||p.data_status===undefined||p.data_status==="verified")P.set(p.id,p)});
  const ok=r=>(r.status==="verified"||(pend&&(r.status==="pending"||r.status==="disputed")))&&P.has(r.parent_person_id)&&P.has(r.child_person_id);
  const R=data.relationships.filter(ok),up=new Map(),down=new Map(),sp=new Map();
  const push=(m,k,v)=>{const a=m.get(k);if(a)a.push(v);else m.set(k,[v])};
  R.forEach(r=>{push(up,r.child_person_id,r);push(down,r.parent_person_id,r)});
  (data.marriages||[]).forEach(m=>{if(P.has(m.person_one_id)&&P.has(m.person_two_id)){push(sp,m.person_one_id,m);push(sp,m.person_two_id,m)}});
  const bio=r=>r.relationship_type==="biological";
  const parents=(id,all)=>(up.get(id)||[]).filter(r=>all||bio(r));
  const children=(id,all)=>(down.get(id)||[]).filter(r=>all||bio(r));
  const spouses=id=>(sp.get(id)||[]).map(m=>({m,id:m.person_one_id===id?m.person_two_id:m.person_one_id}));
  /* Telusur berlapis; tiap orang dicatat sekali pada generasi terdekat, jadi aman dari siklus */
  function walk(id,next,max){const gen=new Map([[id,0]]);let cur=[id],g=0;
    while(cur.length&&g<(max||60)){g++;const nx=[];cur.forEach(x=>next(x).forEach(y=>{if(!gen.has(y)){gen.set(y,g);nx.push(y)}}));cur=nx}
    gen.delete(id);return gen}
  const ancestors=(id,max)=>walk(id,x=>parents(x).map(r=>r.parent_person_id),max);
  const descendants=(id,max)=>walk(id,x=>children(x).map(r=>r.child_person_id),max);
  function siblings(id){const mine=parents(id).map(r=>r.parent_person_id),s=new Map();
    mine.forEach(p=>children(p).forEach(r=>{if(r.child_person_id!==id)s.set(r.child_person_id,(s.get(r.child_person_id)||0)+1)}));
    return[...s].map(([k,n])=>({id:k,full:mine.length>1&&n>1}))}
  /* "Ahmad bin Abdullah bin Hasan": garis ayah kandung */
  function nasab(id,max){const out=[],seen=new Set();let x=id;
    while(x&&!seen.has(x)&&out.length<(max||12)){seen.add(x);out.push(P.get(x));const f=parents(x).find(r=>r.parent_role==="father");x=f&&f.parent_person_id}
    /* nama yang sudah memuat "bin ..." dipotong agar tidak tertulis dua kali; yang teratas dibiarkan utuh */
    const nm=(p,i)=>i===out.length-1?p.full_name:p.full_name.replace(/\s+(bin|binti|bt)\.?\s.*$/i,"");
    return out.map((p,i)=>i===0?nm(p,0):(out[i-1].gender==="female"?"binti ":"bin ")+nm(p,i)).join(" ")}
  /* Himpunan orang untuk digambar + garis */
  function tree(id,mode,depth,limit){
    const gen=new Map([[id,0]]);
    if(mode!=="down")ancestors(id,depth).forEach((g,k)=>gen.set(k,-g));
    if(mode!=="up")descendants(id,depth).forEach((g,k)=>{if(!gen.has(k))gen.set(k,g)});
    const list=[...gen].sort((a,b)=>Math.abs(a[1])-Math.abs(b[1])),cut=Math.max(0,list.length-(limit||400));
    const keep=new Map(list.slice(0,limit||400));
    if(mode!=="up")[...keep].forEach(([k,g])=>{if(g>=0)spouses(k).forEach(s=>{if(!keep.has(s.id))keep.set(s.id,g)});
      /* orang tua lain dari anak yang tampil */
      if(g>0)parents(k).forEach(r=>{if(!keep.has(r.parent_person_id))keep.set(r.parent_person_id,g-1)})});
    parents(id,true).concat(children(id,true)).filter(r=>!bio(r)).forEach(r=>{const o=r.parent_person_id===id?r.child_person_id:r.parent_person_id;
      if(!keep.has(o))keep.set(o,o===r.parent_person_id?-1:1)});
    const rels=R.filter(r=>keep.has(r.parent_person_id)&&keep.has(r.child_person_id));
    const mars=(data.marriages||[]).filter(m=>keep.has(m.person_one_id)&&keep.has(m.person_two_id));
    return{nodes:[...keep].map(([k,g])=>({id:k,generation:g,person:P.get(k)})),rels,mars,cut}}
  /* Hubungan dua orang lewat leluhur bersama terdekat */
  function kinship(a,b){
    const A=ancestors(a),B=ancestors(b);A.set(a,0);B.set(b,0);let best=null;
    A.forEach((x,k)=>{if(B.has(k)){const y=B.get(k);if(!best||x+y<best.a+best.b)best={a:x,b:y,ids:[k]};else if(x+y===best.a+best.b&&x===best.a)best.ids.push(k)}});
    if(!best)return spouses(a).some(s=>s.id===b)?{label:"Pasangan (suami/istri)",ids:[]}:null;
    const g=P.get(b).gender,pick=(m,f,u)=>g==="male"?m:g==="female"?f:u,{a:x,b:y}=best;let l;
    if(!x&&!y)l="Orang yang sama";
    else if(!y)l=x===1?pick("Ayah","Ibu","Orang tua"):x===2?pick("Kakek","Nenek","Kakek/nenek"):"Leluhur "+x+" generasi di atas";
    else if(!x)l=y===1?"Anak":y===2?"Cucu":y===3?"Cicit":"Keturunan "+y+" generasi di bawah";
    else if(x===1&&y===1)l=best.ids.length>1?"Saudara kandung":"Saudara (satu orang tua yang tercatat sama)";
    else if(x===2&&y===1)l=pick("Paman","Bibi","Paman/bibi");
    else if(x===1&&y===2)l="Keponakan";
    else if(x===y)l=x===2?"Sepupu":x===3?"Sepupu dua kali":"Sepupu "+(x-1)+" kali";
    else l="Kerabat: "+x+" generasi ke atas, "+y+" ke bawah dari leluhur bersama";
    return{label:l,ids:best.ids}}
  return{P,parents,children,spouses,siblings,ancestors,descendants,nasab,tree,kinship}}
/* Kemungkinan data ganda: nama sama setelah gelar dan tanda baca diabaikan */
const norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\b(h|hj|haji|hajjah|kh|ust|ustadz|dr|drs|ir|alm|almh|almarhum|almarhumah)\b\.?/g," ").replace(/[^a-z0-9]+/g," ").trim();
function duplicates(persons,d,self){const n=norm(d.full_name);if(!n)return[];const y=+(d.birth_date||"").slice(0,4)||+d.birth_year||0;
  return persons.filter(p=>p.id!==self&&norm(p.full_name)===n&&(!y||!p.birth_year||Math.abs(p.birth_year-y)<=2))}
const api={Genealogy,duplicates,norm};
if(typeof module!=="undefined")module.exports=api;else Object.assign(root,api);
})(typeof window!=="undefined"?window:globalThis);
