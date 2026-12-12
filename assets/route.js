let visitRouteLine=null,visitRouteNodes=null;
function formatDistance(meters){return meters<1000?`${Math.round(meters)} 米`:`${(meters/1000).toFixed(1)} 千米`}
function legAdvice(meters){return meters===0?'同楼盘步行 · 核对不同门位':meters<=600?'建议步行':'建议共享单车'}
function renderVisitRoute(){
 const checked=ROUTE.order.filter(isChecked).length;
 const upcoming=ROUTE.order.find(n=>!isChecked(n));
 $('#routeSummary').textContent=`已完成 ${checked} 站 · 剩余 ${20-checked} 站`;
 $('#routeProgress').value=checked;
 $('#routeStops').innerHTML=ROUTE.order.map((n,i)=>{
  const d=DATA.find(d=>d.n===n),leg=ROUTE.legs[i-1];
  const segment=leg?(leg.meters===0?legAdvice(0):`直线约 ${formatDistance(leg.meters)} · ${legAdvice(leg.meters)}`):'起点 · 请先到达这里';
  return `<li class="${isChecked(n)?'stop-done':n===upcoming?'stop-next':'stop-pending'}" ${n===upcoming?'aria-current="step"':''}><p class="route-leg">${segment}</p><div class="route-stop"><span class="route-sequence">${isChecked(n)?'✓':i+1}</span><div>${n===upcoming?'<span class="next-badge">下一站</span>':''}<strong>${n} 号 · ${escapeHTML(d['楼盘名称'])}</strong><p>${escapeHTML(d['地址'])}</p><small>${isChecked(n)?'已打卡':'待前往'} · ${escapeHTML(gateText(d))}</small></div><button class="text-button" data-route-stop="${n}">查看</button></div></li>`;
 }).join('');
 $('#routeNext').disabled=upcoming===undefined;
 $('#routeNext').textContent=upcoming===undefined?'已全部打卡':`查看 ${upcoming} 号`;
}
function openVisitRoute(){
 renderVisitRoute();$('#visitRoute').showModal();
 const stops=$('#routeStops'),active=stops.querySelector('.stop-next');
 stops.scrollTop=active?active.offsetTop:0;
}
let inOverview=false;
function setOverview(value){
 inOverview=value;
 $('#mapOverview').textContent=value?'聚焦下一站':'查看全程';
}
function fitRouteOverview(){if(!map)return;setOverview(true);map.fitBounds(L.latLngBounds(ROUTE.order.map(n=>DATA.find(d=>d.n===n).coord)),{paddingTopLeft:[45,80],paddingBottomRight:[45,$('#mapJourney').offsetHeight+48],maxZoom:14,animate:false})}
function gateText(d){
 const gate=d['门的方位']||'原表未注明';
 return gate.startsWith('原表未注明')?d['道闸位置']+' · 门位请现场核对':gate+' · '+d['道闸位置'];
}
function updateMapCard(){
 const {completed,latest,next}=journeyState(),d=DATA.find(p=>p.n===next),last=DATA.find(p=>p.n===latest);

 $('#mapOverview').hidden=!d;
 $('#mapProgress').textContent=`已完成 ${completed.length} / 20`;
 $('#mapRecent').textContent=last?`最近打卡：${latest}号 · ${last['楼盘名称']}`:'尚未开始，先前往起点';
 $('#mapDestination').textContent=d?`${completed.length?'下一站':'第一站'}  ${next}号 · ${d['楼盘名称']}`:'20 站，全线拿下。今天的你，真牛。';
 $('#mapAddress').textContent=d?`${d['地址']} · ${d['地址'].includes(d['门的方位'])?d['道闸位置']:gateText(d)}`:'20 站全部完成，记录已保存在当前浏览器。';
 $('#mapAdvice').textContent=d&&last?`直线约 ${formatDistance(map.distance(last.coord,d.coord))} · ${legAdvice(Math.round(map.distance(last.coord,d.coord)))}`:d?'到达后点击打卡，自动切换下一站':'';
 $('#mapNavigate').hidden=!d;$('#mapCheckin').hidden=!d;$('#mapUndo').hidden=!last;
}
function focusMapLeg(){
 setOverview(false);
 const {latest,next}=journeyState();if(next===undefined){fitRouteOverview();return}
 const points=[DATA.find(d=>d.n===next).coord];if(latest!==undefined)points.push(DATA.find(d=>d.n===latest).coord);
 map.fitBounds(points,{paddingTopLeft:[55,Math.min(132,Math.max(90,map.getSize().y*.21))],paddingBottomRight:[55,$('#mapJourney').offsetHeight+48],maxZoom:17,animate:false});
}
function drawRouteOverlay(){
 document.body.classList.add('route-overview');leaderLayer.clearLayers();updateMapCard();
 if(!map.getPane('routeNodes'))map.createPane('routeNodes');
 map.getPane('routeNodes').style.zIndex=610;map.getPane('routeNodes').style.pointerEvents='none';
 if(visitRouteLine)map.removeLayer(visitRouteLine);if(visitRouteNodes)map.removeLayer(visitRouteNodes);
 const {latest,next}=journeyState();
 visitRouteLine=L.layerGroup().addTo(map);visitRouteNodes=L.layerGroup().addTo(map);
 ROUTE.order.forEach((n,i)=>{
  const d=DATA.find(x=>x.n===n),done=isChecked(n),active=n===next;
  if(i){const prev=DATA.find(x=>x.n===ROUTE.order[i-1]);L.polyline([prev.coord,d.coord],{color:done&&isChecked(prev.n)?'#aab3bf':'#8c9eb7',weight:3,opacity:.65,interactive:false}).addTo(visitRouteLine)}
  const size=active?44:32;
  L.marker(d.coord,{pointId:n,keyboard:true,title:`${n} 号 · ${d['楼盘名称']}`,pane:'routeNodes',icon:L.divIcon({className:'route-node-marker '+(active?'node-next':done?'node-done':'node-pending'),html:`<span class="route-node">${n}${done?'<svg class="node-check" viewBox="0 0 16 16" aria-label="已打卡"><path d="m3 8 3 3 7-7"/></svg>':''}</span>`,iconSize:[size,size],iconAnchor:[size/2,size/2]})}).on('click',()=>showDetail(n,true)).addTo(visitRouteNodes);
 });
 if(latest!==undefined&&next!==undefined)L.polyline([DATA.find(d=>d.n===latest).coord,DATA.find(d=>d.n===next).coord],{color:'#2563eb',weight:6,opacity:1,interactive:false}).addTo(visitRouteLine);
 $('#routeMapNote').hidden=true;layoutRouteNodes();
}
function showVisitRouteMap(){
 $('#visitRoute').close();openFullMap();
}
$('#routePlan').onclick=openVisitRoute;$('#closeVisitRoute').onclick=()=>$('#visitRoute').close();
$('#routeStops').onclick=e=>{const button=e.target.closest('[data-route-stop]');if(button){showDetail(Number(button.dataset.routeStop))}};
$('#routeNext').onclick=()=>{const n=ROUTE.order.find(n=>!isChecked(n));if(n!==undefined){showDetail(n)}};
$('#routeOnMap').onclick=showVisitRouteMap;$('#routeMapNote').onclick=()=>{if(visitRouteLine)map.removeLayer(visitRouteLine);if(visitRouteNodes)map.removeLayer(visitRouteNodes);visitRouteLine=null;visitRouteNodes=null;$('#routeMapNote').hidden=true};


function journeyState(){
 const completed=ROUTE.order.filter(isChecked);
 const latest=completed.slice().sort((a,b)=>Date.parse(checkins[DATA.find(d=>d.n===b)['编号']])-Date.parse(checkins[DATA.find(d=>d.n===a)['编号']]))[0];
 return {completed,latest,next:ROUTE.order.find(n=>!isChecked(n))};
}
function renderJourney(){
 const {completed,latest,next}=journeyState();
 const destination=DATA.find(d=>d.n===next),last=DATA.find(d=>d.n===latest);
 $('#completionMedal').hidden=completed.length!==20;
 document.body.classList.toggle('journey-complete',completed.length===20);

 const stamps=$('#stampCircles');
 if(!stamps.childElementCount){
  stamps.innerHTML=ROUTE.order.map(n=>{
   const d=DATA.find(d=>d.n===n);
   return `<span role="listitem"><button class="stamp-circle" type="button" data-point="${n}" aria-haspopup="dialog" title="${n} 号 · ${escapeHTML(d['楼盘名称'])}"><span>${n}</span></button></span>`;
  }).join('');
 }
 for(const button of stamps.querySelectorAll('button')){
  const n=Number(button.dataset.point),done=isChecked(n);
  button.classList.toggle('stamped',done);button.classList.toggle('stamp-next',n===next);
  button.setAttribute('aria-label',button.title+'，'+(done?'已打卡':n===next?'下一站':'待打卡'));
 }
 $('#journeyProgress').innerHTML=`<b>${completed.length}</b> / 20`;
 $('#journeyCurrent').textContent=last?`上次打卡  ${latest} 号 · ${last['楼盘名称']}`:'按路线顺序排列，点击编号查看详情';
 $('#journeyNextLabel').textContent=destination?(completed.length?'下一站':'第一站'):'全部完成';
 $('#journeyNext').disabled=!destination;
 if(destination)$('#journeyNext').setAttribute('aria-label',`查看 ${next} 号 ${destination['楼盘名称']}详情`);
 else $('#journeyNext').removeAttribute('aria-label');
 $('#stopNumber').textContent=next??'';
 $('#journeyNextName').textContent=destination?destination['楼盘名称']:'20 站，全线拿下。';
 $('#nextAddress').textContent=destination?`${destination['区域']}区 · ${destination['地址']}`:'这一程，辛苦了。打卡记录已保存。';
 $('#nextGate').textContent=destination?gateText(destination):'';
 $('#journeyHint').textContent=destination?(last?'直线约 '+formatDistance(map.distance(last.coord,destination.coord))+' · '+legAdvice(Math.round(map.distance(last.coord,destination.coord))):'先前往起点，抵达后打卡'):'';
 $('#homeNavigate').hidden=!destination;$('#homeCheckin').hidden=!destination;$('#undoLast').hidden=!last;
 layout();
 if(document.body.classList.contains('route-overview'))updateMapCard();
}
$('#stampCircles').onclick=e=>{
 const button=e.target.closest('button[data-point]');
 if(button)showDetail(Number(button.dataset.point));
};
$('#journeyNext').onclick=()=>{const {next}=journeyState();if(next!==undefined)showDetail(next)};
function setSnow(enabled){
 document.body.classList.toggle('no-snow',!enabled);
 $('#snowControl').setAttribute('aria-pressed',String(enabled));
}
setSnow(!reduced);
$('#snowControl').hidden=reduced;
$('#snowControl').onclick=()=>setSnow(document.body.classList.contains('no-snow'));
$('#homeNavigate').onclick=()=>{const {next}=journeyState();if(next!==undefined)openNavigation(DATA.find(d=>d.n===next))};
$('#homeCheckin').onclick=()=>{const {next}=journeyState();if(next!==undefined){toggleCheckin(next)}};
$('#undoLast').onclick=()=>{const {latest}=journeyState();if(latest!==undefined){toggleCheckin(latest)}};
function focusJourney(){if(!map||!map.getSize().x)return;const {latest,next}=journeyState();if(next===undefined){fit();return}const points=[DATA.find(d=>d.n===next).coord];if(latest!==undefined)points.push(DATA.find(d=>d.n===latest).coord);map.fitBounds(points,{padding:[55,55],maxZoom:17,animate:false})}
$('#pointSearch').ontoggle=()=>{layout();if(selected===null)fit()};
document.addEventListener('checkinschange',()=>{
 renderJourney();
 if(!reduced && !document.querySelector('dialog[open]')){
  const target=document.body.classList.contains('route-overview')?$('#mapDestination'):$('#journeyNext');
  target.animate?.([{opacity:.4,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:240,easing:'ease-out'});
 }
 if($('#visitRoute').open)renderVisitRoute();
 if(document.body.classList.contains('route-overview')){
  drawRouteOverlay();
  if($('#pointDialog').open&&inOverview)fitRouteOverview();
  else focusMapLeg();
 }
});
window.addEventListener('pageshow',()=>{try{const saved=JSON.parse(localStorage.getItem(CHECKIN_KEY)||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))checkins=saved}catch{}render();renderJourney();if(document.body.classList.contains('route-overview'))drawRouteOverlay()});
renderJourney();

function setMapPreview(visible){
 document.body.classList.toggle('map-preview-visible',visible);

 if(visible&&onlineTiles&&!map.hasLayer(onlineTiles))onlineTiles.addTo(map);
 if(!visible&&onlineTiles&&map.hasLayer(onlineTiles))map.removeLayer(onlineTiles);
 layout();
}
function setCardExpanded(expanded){
 $('#mapJourney').classList.toggle('compact',!expanded);
 $('#toggleCard').setAttribute('aria-expanded',String(expanded));
 $('#toggleCard').setAttribute('aria-label',expanded?'收起行动卡':'展开行动卡');
}
$('#toggleCard').onclick=()=>{
 setCardExpanded($('#mapJourney').classList.contains('compact'));
 if(inOverview)fitRouteOverview();
 else focusMapLeg();
};
function dismissFeedback(){
 clearTimeout(joyTimer);
 $('#checkinJoy').hidden=true;
 $('#toast').style.display='none';
}
function openFullMap(locate=false){
 dismissFeedback();
 setCardExpanded(true);
 if(!locate&&location.hash!=='#map')history.pushState(null,'','#map');
 selected=null;expanded=false;listView();
 document.body.classList.add('location-mode');document.body.classList.toggle('route-overview',!locate);$('#returnJourney').hidden=false;
 setMapPreview(true);map.invalidateSize({pan:false});
 $('#locationStatus').hidden=!locate;
 if(locate){focusJourney();locateMe()}else {drawRouteOverlay();focusMapLeg()}
}
$('#previewMap').onclick=()=>openFullMap();
$('#locateFromHome').onclick=()=>openFullMap(true);
function returnToJourney(){
 dismissFeedback();
 const url=new URL(location.href);
 if(url.hash==='#map')url.hash='';
 if(url.searchParams.get('preview')==='1')url.searchParams.delete('preview');
 if(url.href!==location.href)history.replaceState(history.state,'',url);
 if(visitRouteLine)map.removeLayer(visitRouteLine);if(visitRouteNodes)map.removeLayer(visitRouteNodes);visitRouteLine=null;visitRouteNodes=null;$('#routeMapNote').hidden=true;
 document.body.classList.remove('location-mode','route-overview');$('#returnJourney').hidden=true;
 selected=null;expanded=false;listView();setMapPreview(false);renderJourney();window.scrollTo(0,0);
}
$('#returnJourney').onclick=returnToJourney;
window.addEventListener('hashchange',()=>{
 if(location.hash==='#map')openFullMap();
 else if(document.body.classList.contains('location-mode'))returnToJourney();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&document.body.classList.contains('location-mode'))returnToJourney()});

let joyTimer;
document.addEventListener('checkinschange',event=>{
 clearTimeout(joyTimer);$('#checkinJoy').hidden=true;
 if(!event.detail?.checked||$('#pointDialog').open||document.body.classList.contains('location-mode'))return;
 const d=DATA.find(d=>d.n===event.detail.n),count=journeyState().completed.length;
 $('#joyTitle').textContent='这一站完成啦！';
 $('#joyText').textContent=`${d.n} 号 · ${d['楼盘名称']} · ${count}/20`;
 $('#checkinJoy').hidden=false;$('#toast').style.display='none';

 joyTimer=setTimeout(()=>{$('#checkinJoy').hidden=true},1700);
});

$('#restartJourney').onclick=()=>$('#restartDialog').showModal();
$('#cancelRestart').onclick=()=>$('#restartDialog').close();
$('#confirmRestart').onclick=()=>{
 try{localStorage.removeItem(CHECKIN_KEY)}catch{toast('未能清空记录，请检查浏览器存储权限后重试');return}
 checkins={};clearTimeout(joyTimer);$('#checkinJoy').hidden=true;
 if(visitRouteLine){map.removeLayer(visitRouteLine);visitRouteLine=null}$('#routeMapNote').hidden=true;
 region='全部';$('#search').value='';$('#restartDialog').close();returnToJourney();renderVisitRoute();toast(`已重新开始，从 ${ROUTE.start} 号出发`);
};


if(new URLSearchParams(location.search).get('preview')==='1'||location.hash==='#map')openFullMap();

$('#mapNavigate').onclick=()=>{const {next}=journeyState();if(next!==undefined)openNavigation(DATA.find(d=>d.n===next))};
$('#mapCheckin').onclick=()=>{const {next}=journeyState();if(next!==undefined){toggleCheckin(next)}};
$('#mapUndo').onclick=()=>{const {latest}=journeyState();if(latest!==undefined){toggleCheckin(latest)}};
$('#mapOverview').onclick=()=>{
 if(inOverview)focusMapLeg();
 else fitRouteOverview();
};

let finishReturnFocus=null;
function showFinishCelebration(){
 const dialog=$('#finishCelebration');if(dialog.open)return;
 finishReturnFocus=document.activeElement;
 clearTimeout(joyTimer);$('#checkinJoy').hidden=true;
 dialog.showModal();$('#closeFinish').focus();
}
$('#closeFinish').onclick=()=>$('#finishCelebration').close();
$('#finishCelebration').addEventListener('close',()=>{if(finishReturnFocus?.isConnected&&!finishReturnFocus.hidden)finishReturnFocus.focus()});
document.addEventListener('checkinschange',event=>{if(event.detail?.checked&&journeyState().completed.length===20)showFinishCelebration()});
if(new URLSearchParams(location.search).get('celebration')==='preview'){
 const cleanUrl=new URL(location.href);cleanUrl.searchParams.delete('celebration');
 history.replaceState(history.state,'',cleanUrl);
 showFinishCelebration();
}

map?.on('moveend resize',layoutRouteNodes);
for(const sheet of document.querySelectorAll('dialog')){
 sheet.addEventListener('click',event=>{
  if(event.target!==sheet||sheet.id==='finishCelebration')return;
  const r=sheet.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)sheet.close();
 });
}
// Offset only the marker artwork. The route, data and marker lat/lng stay on the true coordinates.
function layoutRouteNodes() {
  if (!visitRouteNodes || !visitRouteLine || !document.body.classList.contains('route-overview')) return;
  const size = map.getSize();
  const bottom = Math.min(size.y, $('#mapJourney').getBoundingClientRect().top - map.getContainer().getBoundingClientRect().top);
  const {latest, next} = journeyState();
  const rank = n => n === next ? 0 : n === latest ? 1 : 2;
  const markers = visitRouteNodes.getLayers().sort((a,b) => rank(a.options.pointId) - rank(b.options.pointId));
  const used = [], guides = [];
  for (const marker of markers) {
    const n = marker.options.pointId, icon = marker.getElement();
    if (!icon) continue;
    const coord = DATA.find(d => d.n === n).coord;
    const source = map.latLngToContainerPoint(coord);
    const r = n === next ? 22 : 16;
    let target = source;
    // Do not pull off-screen points back into the viewport while panning or zoomed in.
    if (source.x >= 0 && source.x <= size.x && source.y >= 60 && source.y <= bottom) {
      const free = p => p.x >= r+6 && p.x <= size.x-r-6 && p.y >= 60+r+5 && p.y <= bottom-r-6 &&
        used.every(u => p.distanceTo(u.p) >= r+u.r+6);
      if (!free(source)) {
        const near = used.filter(u => source.distanceTo(u.p) < r+u.r+6);
        const angle = near.length ? Math.atan2(source.y-near[0].p.y, source.x-near[0].p.x) : 0;
        search: for (let d=4; d<=180; d+=4) {
          for (let i=0; i<24; i++) {
            const a = angle + (i%2 ? i+1 : -i)*Math.PI/24;
            const p = L.point(Math.round(source.x+d*Math.cos(a)), Math.round(source.y+d*Math.sin(a)));
            if (free(p)) { target=p; break search; }
          }
        }
      }
      used.push({p:target, r});
      if (target !== source) guides.push([coord,map.containerPointToLatLng(target)]);
    }
    icon.style.marginLeft = (target.x-source.x-r)+'px';
    icon.style.marginTop = (target.y-source.y-r)+'px';
  }
  // Owned by the route group, so leaving the map removes the guides as well.
  if (!visitRouteLine.guides) {
    visitRouteLine.guides = L.polyline([], {color:'#415c56',weight:1.5,opacity:.75,interactive:false}).addTo(visitRouteLine);
  }
  visitRouteLine.guides.setLatLngs(guides);
}
