(()=> {
'use strict';
if(!map)return;
const specs={
 soda:['Tropical soda apple','#ff4e85','S'],
 devil:["Devil’s fig",'#42e1ff','D']
};
const root=$('nsw-inspection-overlays'), pane=map.createPane('nsw-inspection-reference');
pane.style.zIndex=398;
const cache={};
let pending=null;
const isoSource='https://trade.maps.arcgis.com/apps/webappviewer/index.html';
function source(name){
 const u=new URL(isoSource);
 u.search=new URLSearchParams({id:'a62b0f927ca441f1ba60b2dbfde5e9be',groupfilter:JSON.stringify({WeedName:[name.replace('’',"'")]})});
 return u.href;
}
function external(label,url){const a=element('a',label);a.href=url;a.target='_blank';a.rel='noopener';return a}
function dataset(){
 if(!pending)pending=fetch('./nsw-weed-inspections-2026-12-12.json').then(r=>{
  if(!r.ok)throw Error();return r.json();
 }).catch(e=>{pending=null;throw e;});
 return pending;
}
function inView(cell){return map.getBounds().contains([cell[0],cell[1]]);}
function renderCell(cell,k,layer){
 const [lat,lng,years]=cell,[name,color,letter]=specs[k];
 const count=Object.values(years).reduce((a,b)=>a+b,0);
 const c=L.circleMarker([lat,lng],{pane:'nsw-inspection-reference',radius:Math.min(16,5+Math.sqrt(count)),color,weight:3,fillColor:'#18212a',fillOpacity:.8,bubblingMouseEvents:false}).addTo(layer);
 c.bindTooltip(letter+' · '+count,{direction:'top'});
 c.on('click',e=>{
  if(areaDraft||dropping){map.fire('click',{latlng:e.latlng,originalEvent:e.originalEvent});return;}
  const node=element('div');node.className='reference-popup';
  node.append(element('strong',name+' · NSW inspection detections'),element('p',count+' positive detection records in this roughly 1 km group. Records are not a count of separate inspections or current infestations.'));
  const list=element('ul');
  for(const [year,n] of Object.entries(years))list.append(element('li',year+': '+n+' detection '+(n===1?'record':'records')));
  node.append(list,element('p','Snapshot 12 December 2026. No marker does not mean no inspections.'),external('Open the official NSW WeedWise map',source(name)));
  L.popup({maxWidth:270}).setLatLng(e.latlng).setContent(node).openOn(map);
 });
}
function tally(state){
 if(!state.check.checked||!state.data)return;
 const matches=state.data.cells.filter(inView), total=matches.reduce((sum,c)=>sum+Object.values(c[2]).reduce((a,b)=>a+b,0),0);
 state.status.textContent=total?total.toLocaleString('en-AU')+' detection records in view (grouped).':'No published detections in this view. Inspection coverage is unknown.';
}
for(const [k,[name,color,letter]] of Object.entries(specs)){
 const row=element('div');row.className='reference-row';
 const lbl=element('label'),cb=element('input'),chip=element('span'),hint=element('p');
 cb.type='checkbox';cb.id='nsw-inspection-'+k;chip.className='reference-chip';chip.style.backgroundColor=color;chip.setAttribute('aria-hidden','true');
 hint.className='muted reference-status';hint.id=cb.id+'-status';hint.setAttribute('role','status');cb.setAttribute('aria-describedby',hint.id);
 lbl.append(cb,chip,document.createTextNode(name));row.append(lbl,hint,external('Official '+name+' map',source(name)));root.append(row);
 const state=cache[k]={check:cb,status:hint,layer:L.layerGroup()};
 cb.onchange=async()=>{
  if(!cb.checked){state.layer.remove();hint.textContent='';return;}
  hint.textContent='Loading published inspection detections…';
  try{
   if(!state.data){
    const data=await dataset();if(!cb.checked)return;
    state.data=data.layers[k];if(!state.data)throw Error();
    for(const q of state.data.cells)renderCell(q,k,state.layer);
   }
   state.layer.addTo(map);tally(state);
  }catch{if(cb.checked)hint.textContent='Overlay could not load. Open the official NSW map above.';}
 };
}
map.on('moveend resize',()=>Object.values(cache).forEach(tally));
})();
