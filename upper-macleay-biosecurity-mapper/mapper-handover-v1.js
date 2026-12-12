(()=>{
'use strict';
const el=id=>document.getElementById(id), list=el('handover-results'), search=el('handover-search'), status=el('handover-status');
const prev=el('handover-prev'), next=el('handover-next'), only=el('handover-located'), labels=el('handover-labels');
const limit=20, norm=x=>x.toLocaleLowerCase('en-AU').replace(/\s+/g,' ').trim();
let rows=[], page=0, layer=null;
if(map)layer=L.layerGroup().addTo(map);else labels.disabled=true;
for(const [name,[id,tool,info]] of Object.entries(fieldCategories)){
 const li=element('li'),heading=element('strong',name+' · '+tool);li.value=id;li.append(heading,element('p',info));el('handover-category-list').append(li);
}
function point(raw){
 const location=raw.split(' Location: ')[1]?.split(' Operator/owner: ')[0]||'';
 const hit=location.match(/\blatitude\s+(-?\d+\.\d+),\s*longitude\s+(-?\d+\.\d+)/i);
 if(!hit)return null;
 const v=hit.slice(1).map(Number);
 return Math.abs(v[0])<=90&&Math.abs(v[1])<=180?v:null;
}
function detail(row){
 const root=element('div');
 root.className='reference-popup';
 root.append(element('strong',row.name),element('p',row.id+' · Handover reference, not a saved field observation'),element('p',row.info));
 return root;
}
function labelFor(r,open){
 if(!map||!r.coords)return;
 let marker=layer.getLayers().find(x=>x.refId===r.id);
 if(!marker){
  marker=L.circleMarker(r.coords,{radius:7,color:'#fff',weight:2,fillColor:'#6954a3',fillOpacity:.95,bubblingMouseEvents:false});
  marker.refId=r.id;marker.addTo(layer);
  marker.bindTooltip(element('span',r.name),{direction:'top'});
  marker.on('click',e=>{
   if(areaDraft||dropping){map.fire('click',{latlng:e.latlng,originalEvent:e.originalEvent});return;}
   L.popup({maxWidth:290}).setLatLng(r.coords).setContent(detail(r)).openOn(map);
  });
 }
 if(open){stopDropping();map.setView(r.coords,18,{animate:false});map.getContainer().scrollIntoView({block:'center'});L.popup({maxWidth:290}).setLatLng(r.coords).setContent(detail(r)).openOn(map);}
}
function draw(){
 const words=norm(search.value).split(' ').filter(Boolean), q=norm(search.value);
 let matches=rows.filter(r=>(!only.checked||r.coords)&&words.every(w=>r.index.includes(w)));
 if(q)matches.sort((a,b)=>Number(b.idNorm===q)-Number(a.idNorm===q)||Number(b.nameNorm.includes(q))-Number(a.nameNorm.includes(q)));
 const start=page*limit;list.start=start+1;list.replaceChildren();
 status.textContent=matches.length?'Showing '+(start+1)+'–'+Math.min(start+limit,matches.length)+' of '+matches.length.toLocaleString('en-AU')+' entries. '+rows.filter(r=>r.coords).length+' of '+rows.length.toLocaleString('en-AU')+' have stated coordinates.':'No entries match that search.';
 prev.disabled=page===0;next.disabled=start+limit>=matches.length;
 for(const r of matches.slice(start,start+limit)){
  const li=element('li'), item=element('details'), heading=element('summary',r.id+' · '+r.name);
  item.append(heading,element('p',r.caseTitle),element('p',r.info),element('p',r.coords?'Coordinates stated in handover.':'No coordinate supplied. Not placed on the map.'));
  if(map&&r.coords){const b=element('button','Show reference label on map');b.type='button';b.onclick=()=>{labels.checked=true;labels.dispatchEvent(new Event('change'));labelFor(r,true);};item.append(b);}
  li.append(item);list.append(li);
 }
}
search.oninput=only.onchange=()=>{page=0;draw();};
prev.onclick=()=>{if(page){page--;draw();}};
next.onclick=()=>{if(!next.disabled){page++;draw();}};
prev.disabled=next.disabled=true;
labels.onchange=()=>{if(!layer)return;if(labels.checked)rows.filter(r=>r.coords).forEach(r=>labelFor(r,false));else layer.clearLayers();};
(async()=>{
 try{
  const response=await fetch('./mapper-one-list-2026-12-12.md');if(!response.ok)throw Error();
  const lines=(await response.text()).split(/\r?\n/);
  let caseTitle='', parsed=[];
  for(const line of lines){
   const c=line.match(/^## (Case \d+ — .+)$/);if(c){caseTitle=c[1];continue;}
   const m=line.match(/^- \*\*(\d+-IN\d+) — (.+?)\*\* — (.+)$/);if(!m)continue;
   const [,id,name,info]=m;
   parsed.push({id,name,info,caseTitle,coords:point(info),nameNorm:norm(name),idNorm:norm(id),index:norm(id+' '+name+' '+caseTitle+' '+info)});
  }
  if(parsed.length!==1482||new Set(parsed.map(r=>r.id)).size!==1482)throw Error();
  rows=parsed;draw();if(labels.checked)labels.onchange();
 }catch{status.textContent='The reference list could not load. Refresh or download the original handover below.';}
})();
})();
