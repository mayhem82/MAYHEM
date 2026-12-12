/* Published reference layers only. No field notes, GPS, pins or photos are transmitted. */
(()=>{
'use strict';
if(!map)return;
const six='https://maps.six.nsw.gov.au/arcgis/rest/services/public/';
const env='https://mapprod3.environment.nsw.gov.au/arcgis/rest/services/';
const crown='https://spatial.industry.nsw.gov.au/arcgis/rest/services/Crown_Lands_Reserve/Crown_Council_Reserve_Portal_Prod_v3/';
const gbifDataset='836cfc79-f83f-454d-a98a-2fea4821c324';
const heading={
 reserve:['Council-managed Crown reserves','#ffb952',10,crown+'FeatureServer/0','OBJECTID','OBJECTID,gazetted_reserve_no,reserve_name,management_type,manager,purpose,lots,status,suburb','NSW Crown Lands'],
 roads:['Mapped road corridors','#ff78ab',15,six+'NSW_Cadastre_WFS/MapServer/1','objectid','objectid,cadid,planlabel,classsubtype','NSW Spatial Services'],
 crown:['Mapped Crown roads','#e6ee70',15,env+'ePlanning/Planning_Portal_Crown_Land/MapServer/258','OBJECTID','OBJECTID,CADID,CLASSSUBTYPE','NSW Planning Portal'],
 rivers:['Named rivers and creeks','#4be6f2',10,six+'NSW_Hydrography/MapServer/6','objectid','objectid,topoid,hydronamestring','NSW Spatial Services'],
 drains:['Other drainage lines','#8bbcff',15,six+'NSW_Hydrography/MapServer/3','objectid','objectid,topoid,hydroname','NSW Spatial Services'],
 parks:['National parks and reserves','#81e398',10,env+'Common/Admin_3857/MapServer/20','OBJECTID','OBJECTID,NAME,TYPE,RES_NO','NSW National Parks and Wildlife Service'],
 forest:['State Forests','#ca91fa',10,env+'Common/Admin_3857/MapServer/19','OBJECTID','OBJECTID,NAME,SFNo','Forestry Corporation of NSW'],
 weeds:['Previously reported weeds','#ff963e',14,'https://www.gbif.org/dataset/'+gbifDataset,null,null,'NSW Biosecurity Information System, via Atlas of Living Australia and GBIF']
};
const pane='field-reference-overlays';map.createPane(pane);map.getPane(pane).style.zIndex=395;
const control=$('reference-controls'), states=new Map(), max=900, step=300;
let reserveSnapshot;
const statuses={
 reserve:'Snapshot 12 December 2026. Covers reserves appointed or devolved to councils, not all Crown land.',
 roads:'Shows mapped corridors, not maintenance responsibility, legal access or whether a track is open.',
 crown:'Planning Portal classification. Verify the current road authority separately.',
 rivers:'Shows mapped river and creek names, not proven flow direction or weed spread.',
 drains:'Mapped drainage includes unnamed lines. It does not prove active flow.',
 parks:'Formal reserve boundaries. Does not establish permission to enter.',
 forest:'Mapped State Forest estate. Check access conditions separately.',
 weeds:'Historical reports are not current infestations. Roughly 100 m groups; zoom for fewer points in view.'
};
const coverage=[151.65,-31.34,152.92,-30.35];
function view(){
 const b=map.getBounds();
 const v=[Math.max(coverage[0],b.getWest()),Math.max(coverage[1],b.getSouth()),Math.min(coverage[2],b.getEast()),Math.min(coverage[3],b.getNorth())];
 return v[0]<v[2]&&v[1]<v[3]?v.map(n=>n.toFixed(6)):null;
}
function link(name,url){const a=element('a',name);a.href=url;a.target='_blank';a.rel='noopener';return a}
function datum(node,k,v){if(v!==undefined&&v!==null&&v!=='')node.append(element('p',k+': '+v))}
function card(k,props){
 const s=heading[k], node=element('div');
 node.className='reference-popup';
 const titles={reserve:props.reserve_name||'Crown reserve',roads:'Mapped road corridor',crown:'Mapped Crown road',rivers:props.hydronamestring||'Named watercourse',drains:props.hydroname||'Unnamed drainage',parks:props.NAME||'NPWS reserve',forest:props.NAME||'State Forest'};
 node.append(element('strong',titles[k]));
 const items={
  reserve:[['Listed manager',props.manager||'Not listed'],['Management type',props.management_type],['Gazetted reserve number',props.gazetted_reserve_no],['Purpose',props.purpose],['Lot/plan',props.lots],['Register status',props.status],['Locality',props.suburb]],
  roads:[['Cadastre ID',props.cadid],['Plan',props.planlabel]],
  crown:[['Cadastre ID',props.CADID],['Classification','Crown Road']],
  rivers:[['Feature ID',props.topoid]],drains:[['Feature ID',props.topoid]],
  parks:[['Reserve type',props.TYPE],['Reserve number',props.RES_NO]],forest:[['State Forest number',props.SFNo]]
 };
 for(const [label,value] of items[k])datum(node,label,value);
 node.append(element('p',statuses[k]),link(s[6]+' source', s[3]));
 return node;
}
function showPopup(e,node){
 if(areaDraft||dropping){map.fire('click',{latlng:e.latlng,originalEvent:e.originalEvent});return;}
 L.popup({maxWidth:275}).setLatLng(e.latlng).setContent(node).openOn(map);
}
async function json(url,params,signal){
 const uri=new URL(url);uri.search=new URLSearchParams(params);
 const timer=AbortSignal.timeout(18000);
 const r=await fetch(uri,{signal:AbortSignal.any([signal,timer]),credentials:'omit',referrerPolicy:'no-referrer'});
 if(!r.ok)throw Error('HTTP '+r.status);
 const data=await r.json();
 if(data.error)throw Error('Source request failed');
 return data;
}
async function reserveData(b,signal){
 if(!reserveSnapshot){
  const response=await fetch('./crown-reserves-2026-12-12.geojson',{signal,credentials:'omit'});
  if(!response.ok)throw Error('Missing regional reserve snapshot');
  reserveSnapshot=await response.json();
 }
 const [west,south,east,north]=b.map(Number);
 const features=reserveSnapshot.features.filter(f=>L.geoJSON(f).getBounds().intersects([[south,west],[north,east]]));
 return {features,limited:false};
}
async function arc(k,b,signal){
 const s=heading[k],features=[];
 const p={f:'geojson',where:k==='crown'?'CLASSSUBTYPE=3':'1=1',geometry:b.join(','),geometryType:'esriGeometryEnvelope',inSR:4326,outSR:4326,spatialRel:'esriSpatialRelIntersects',outFields:s[5],geometryPrecision:6,orderByFields:s[4]+' ASC',resultRecordCount:step};
 let limited=false;
 for(let i=0;i<max;i+=step){
  const response=await json(s[3]+'/query',{...p,resultOffset:i},signal);
  if(!Array.isArray(response.features))throw Error('Missing map features');
  features.push(...response.features.filter(f=>f.geometry));
  const more=response.properties?.exceededTransferLimit||response.exceededTransferLimit;
  if(response.features.length<step&&!more)break;
  if(response.features.length===0)throw Error('Incomplete map features');
  if(i+step>=max)limited=true;
 }
 return {features,limited};
}
function renderGeo(k,data){
 const color=heading[k][1];
 return L.geoJSON(data.features,{pane,bubblingMouseEvents:false,
  style:{pane,bubblingMouseEvents:false,color,weight:['rivers','drains'].includes(k)?3:2,fillOpacity:.11,dashArray:k==='drains'?'3 4':k==='roads'?'6 4':null},
  onEachFeature:(f,l)=>{l.on('click',e=>showPopup(e,card(k,f.properties||{})));}
 });
}
async function weedData(b,signal){
 const p={datasetKey:gbifDataset,hasCoordinate:'true',hasGeospatialIssue:'false',decimalLatitude:b[1]+','+b[3],decimalLongitude:b[0]+','+b[2],occurrenceStatus:'PRESENT',limit:step},rows=[];
 let available=0, limited=false;
 for(let i=0;i<max;i+=step){
  const r=await json('https://api.gbif.org/v1/occurrence/search',{...p,offset:i},signal);
  if(!Array.isArray(r.results))throw Error('Missing occurrence results');
  rows.push(...r.results);available=Number(r.count)||rows.length;
  if(r.endOfRecords||r.results.length<step)break;
  if(i+step>=max)limited=available>rows.length;
 }
 const groups=new Map();
 for(const r of rows){
  if(!Number.isFinite(r.decimalLatitude)||!Number.isFinite(r.decimalLongitude))continue;
  const lat=Math.floor(r.decimalLatitude*1000),lng=Math.floor(r.decimalLongitude*1000),key=lat+','+lng;
  if(!groups.has(key))groups.set(key,{lat:(lat+.5)/1000,lng:(lng+.5)/1000,rows:[]});
  groups.get(key).rows.push(r);
 }
 return {groups,available,limited,count:rows.length};
}
function renderWeeds(data){
 const group=L.layerGroup();
 for(const g of data.groups.values()){
  const c=L.circleMarker([g.lat,g.lng],{pane,bubblingMouseEvents:false,radius:Math.min(15,5+Math.sqrt(g.rows.length)),color:'#ff963e',weight:2,fillOpacity:.8}).addTo(group);
  c.on('click',e=>{
   if(areaDraft||dropping){showPopup(e,null);return}
   const node=element('div');node.className='reference-popup';node.append(element('strong',g.rows.length+' historical weed '+(g.rows.length===1?'record':'records')+' in this group'));
   node.append(element('p','Approximate grouping, not where you placed a pin. Dates and accuracy are as supplied.'));
   for(const r of g.rows.slice(0,12)){
    const data=element('p');const name=r.species||r.scientificName||'Unlabelled record';
    if(/^\d+$/.test(String(r.key)))data.append(link(name,'https://www.gbif.org/occurrence/'+r.key));else data.append(document.createTextNode(name));
    data.append(document.createTextNode(' · '+(r.eventDate?.slice(0,10)||'Date not supplied')+' · '+(r.coordinateUncertaintyInMeters!=null?'uncertainty '+r.coordinateUncertaintyInMeters+' m':'accuracy not supplied')));
    node.append(data);
   }
   if(g.rows.length>12)node.append(element('p','First 12 records shown. Follow the dataset link for the full register.'));
   node.append(link('NSW weed occurrence dataset, via GBIF',heading.weeds[3]));
   showPopup(e,node);
  });
 }
 return group;
}
function clear(s){if(s.layer)map.removeLayer(s.layer);s.layer=null}
function describe(s,text){s.status.textContent=text}
async function refresh(k){
 const s=states.get(k),c=heading[k];
 s.pending?.abort();s.pending=null;
 if(!s.box.checked){clear(s);s.key=null;describe(s,'');return;}
 if(map.getZoom()<c[2]){clear(s);s.key=null;describe(s,'Zoom in to '+c[2]+' or closer.');return;}
 const b=view();if(!b){clear(s);s.key=null;describe(s,'Move back to the Upper Macleay coverage area.');return;}
 const key=b.join(',');if(s.key===key)return;
 const abort=new AbortController();s.pending=abort;
 clear(s);describe(s,'Loading official records…');
 try{
  const data=k==='reserve'?await reserveData(b,abort.signal):k==='weeds'?await weedData(b,abort.signal):await arc(k,b,abort.signal);
  if(abort.signal.aborted||s.pending!==abort)return;
  s.layer=(k==='weeds'?renderWeeds(data):renderGeo(k,data)).addTo(map);s.key=key;
  const count=k==='weeds'?data.count:data.features.length;
  describe(s,count?count.toLocaleString('en-AU')+' '+(k==='weeds'?'reports':'mapped features')+' in this view.'+(data.limited?' Partial: zoom in to see the rest.':''):'No records returned for this view. That does not prove absence.');
 }catch(e){if(!abort.signal.aborted){s.key=null;describe(s,'Source did not load. Toggle off and on to retry, or open the source below.');}}
 finally{if(s.pending===abort)s.pending=null;}
}
for(const [k,s] of Object.entries(heading)){
 const row=element('div');row.className='reference-row';const label=element('label'),box=element('input');
 box.type='checkbox';box.id='reference-'+k;box.setAttribute('aria-describedby','reference-status-'+k);
 const chip=element('span');chip.className='reference-chip';chip.style.backgroundColor=s[1];chip.setAttribute('aria-hidden','true');
 label.append(box,chip,document.createTextNode(s[0]));const status=element('p');status.id='reference-status-'+k;status.className='muted reference-status';status.setAttribute('role','status');
 row.append(label,status);control.append(row);
 states.set(k,{box,status});box.addEventListener('change',()=>refresh(k));
 const item=element('li');item.append(link(s[0]+' — '+s[6],s[3]));$('reference-sources').append(item);
}
let timer;
map.on('moveend resize',()=>{clearTimeout(timer);timer=setTimeout(()=>{for(const [k,s] of states)if(s.box.checked)refresh(k)},330);});
})();
