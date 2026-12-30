(() => {
 'use strict';
 const KEY='steam-oled-library-tools-v2',LEGACY_KEY='steam-oled-library-tools-v1',MAX_QUEUE=100,MAX_NOTE=20000;
 const validID=id=>Number.isSafeInteger(id)&&id>0&&id<=4294967295;
 const empty=()=>({version:2,queue:[],notes:{}});
 const labels=['Playing','On Hold','Planning to Play','Completed','100% Completed','Dropped'];
 const installed=a=>!!(a.local_per_client_data?.installed??a.installed);
 function overview(all,details,data,p,now=Date.now()/1000){
  const rows={resume:[],almost:[],forgotten:[],unplayed:[],updated:[],quick:[],statusShelf:[]};
  const stats={minutes:0,recent:0,disk:0,sizes:0,played:0,finished:0,have:0,total:0,known:0,leader:null};
  const cutoff=new Date(now*1000);cutoff.setMonth(cutoff.getMonth()-6);
  for(const a of all){
   const id=a.appid,last=a.rt_last_time_played||0,min=a.minutes_playtime_forever||0,local=installed(a),tag=data.statuses?.[id];
   let d;if(p.dashboard||p.almost||(p.updated&&local))try{d=details(id);}catch{}
   if(p.dashboard){
    stats.minutes+=min;
    if(Number.isFinite(a.minutes_playtime_last_two_weeks)){stats.hasRecent=true;stats.recent+=a.minutes_playtime_last_two_weeks;}
    if(local&&Number(a.size_on_disk)>0){stats.disk+=Number(a.size_on_disk);stats.sizes++;}
    if(min||last)stats.played++;
    if(min>(stats.leader?.minutes_playtime_forever||0))stats.leader=a;
   }
   const ach=d?.achievements;
   if(ach?.nTotal>0&&ach.nAchieved>=0&&ach.nAchieved<=ach.nTotal){
    stats.known++;stats.have+=ach.nAchieved;stats.total+=ach.nTotal;
    if(ach.nTotal===ach.nAchieved)stats.finished++;
    else if(p.almost&&ach.nAchieved>=.8*ach.nTotal)rows.almost.push(a);
   }
   if(p.resume&&last&&last<=now-14*86400&&last>=cutoff/1000&&!(p.statusEnabled&&labels.indexOf(tag)>=3))rows.resume.push(a);
   if(p.forgotten&&last&&last<cutoff/1000)rows.forgotten.push(a);
   if(p.unplayed&&!last&&!min)rows.unplayed.push(a);
   if(p.updated&&local&&!d?.bIsThirdPartyUpdater&&d?.rtLastUpdated>=now-30*86400&&d.rtLastUpdated<=now)rows.updated.push(a);
   if(p.quick&&data.quick?.[id])rows.quick.push(a);
   if(p.statusEnabled&&p.statusShelf&&tag)rows.statusShelf.push(a);
  }
  rows.resume.sort((a,b)=>b.rt_last_time_played-a.rt_last_time_played);
  return {rows,stats};
 }
 function validate(value){
  if(!value||![1,2].includes(value.version)||!Array.isArray(value.queue)||!value.notes||typeof value.notes!=='object'||Array.isArray(value.notes))throw Error('Unsupported library data.');
  if(value.queue.length>MAX_QUEUE||value.queue.some(id=>!validID(id))||new Set(value.queue).size!==value.queue.length)throw Error('Queue must contain up to 100 unique game IDs.');
  const notes={};let count=0;
  if(Object.keys(value.notes).length>1000)throw Error('Maximum 1,000 notes.');
  for(const [id,input] of Object.entries(value.notes)){
   if(!validID(Number(id))||String(Number(id))!==id)throw Error('Invalid game ID.');
   let list=input;
   if(value.version===1){if(typeof input!=='string'||input.length>MAX_NOTE)throw Error('Invalid legacy note.');list=input?[{id:'legacy-'+id,title:'Saved note',text:input,created:0,updated:0}]:[];}
   if(!Array.isArray(list)||list.length>100)throw Error('Maximum 100 notes per game.');
   const ids=new Set();notes[id]=list.map(n=>{
    if(!n||typeof n.id!=='string'||!(/^[a-zA-Z0-9-]{1,80}$/).test(n.id)||ids.has(n.id)||typeof n.title!=='string'||n.title.length>120||typeof n.text!=='string'||n.text.length>MAX_NOTE||!Number.isSafeInteger(n.created)||!Number.isSafeInteger(n.updated)||n.created<0||n.updated<n.created||n.updated>8640000000000000)throw Error('Invalid notebook entry.');
    ids.add(n.id);if(++count>1000)throw Error('Maximum 1,000 notes.');return {id:n.id,title:n.title,text:n.text,created:n.created,updated:n.updated};
   });
  }
  const result={version:2,queue:[...value.queue],notes};
  for(const key of ['statuses','quick']){
   if(!Object.hasOwn(value,key))continue;
   const map=value[key];
   if(!map||typeof map!=='object'||Array.isArray(map))throw Error('Invalid game labels.');
   result[key]={};
   for(const [id,v] of Object.entries(map)){
    if(!validID(+id)||String(+id)!==id||!(key==='quick'?v===true:labels.includes(v)))throw Error('Invalid game label.');
    result[key][id]=v;
   }
  }
  return result;
 }
 function createStore(storage){
  let data=empty(),error='';
  const read=()=>storage.getItem(KEY)??storage.getItem(LEGACY_KEY);
  try{const raw=read();if(raw)data=validate(JSON.parse(raw));}catch{error='Saved library data could not be read. Export the raw backup before replacing it.';}
  const write=(next,replace=false)=>{
   if(error&&!replace)throw Error(error);
   const clean=validate(next);
   try{storage.setItem(KEY,JSON.stringify(clean));}catch{throw Error('Could not save. Your previous data is intact. Copy or export your changes and try again.');}
   data=clean;error='';return clean;
  };
  return {
   get data(){return validate(data);},get error(){return error;},
   mark(key,id,v){if(!['statuses','quick'].includes(key)||!validID(id))throw Error('Invalid game.');const map={...data[key]};if(v)map[id]=v;else delete map[id];write({...data,[key]:map});},
   latest(id){return data.notes[id]?.reduce((best,n)=>!best||n.updated>best.updated?n:best,null);},
   add(id){if(!validID(id))throw Error('Invalid game.');if(data.queue.includes(id))return;write({...data,queue:[...data.queue,id]});},
   remove(id){write({...data,queue:data.queue.filter(n=>n!==id)});},
    move(id,offset){const queue=[...data.queue],i=queue.indexOf(id),j=i+offset;if(i<0||j<0||j>=queue.length)return;[queue[i],queue[j]]=[queue[j],queue[i]];write({...data,queue});},
    moveTo(id,target){const queue=[...data.queue],i=queue.indexOf(id);if(i<0||!Number.isInteger(target)||target<0||target>=queue.length)return;queue.splice(i,1);queue.splice(target,0,id);write({...data,queue});},
   saveNote(id,entry){if(!validID(id))throw Error('Invalid game.');const list=[...(data.notes[id]||[])],i=list.findIndex(n=>n.id===entry.id);if(i<0)list.push(entry);else list[i]=entry;write({...data,notes:{...data.notes,[id]:list}});},
   deleteNote(id,noteID){write({...data,notes:{...data.notes,[id]:(data.notes[id]||[]).filter(n=>n.id!==noteID)}});},
   reload(){try{const raw=read();data=raw?validate(JSON.parse(raw)):empty();error='';}catch{error='Saved library data could not be read. Export the raw backup before replacing it.';}},
   exportText(){if(error)return read()||'';return JSON.stringify({format:'steam-oled-library',...data},null,2);},
   importText(text){const next=parseImport(text);write(next,true);},
  };
 }
 function parseImport(text){
  if(typeof text!=='string'||text.length>24000000)throw Error('Backup is too large (maximum 24 million characters).');
  const value=JSON.parse(text);if(value?.format!=='steam-oled-library')throw Error('Choose a STEAM OLED library backup, not a settings backup.');return validate(value);
 }
 function candidates(apps,filters,queue){return apps.filter(app=>(!filters.installed||Array.from(app.per_client_data||[]).some(c=>c.installed))&&(!filters.unplayed||(!app.rt_last_time_played&&!(app.minutes_playtime_forever>0)))&&(!filters.queued||queue.includes(app.appid)));}
 function pick(apps,lastID,random=Math.random){if(!apps.length)return null;const pool=apps.length>1?apps.filter(a=>a.appid!==lastID):apps;return pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];}
 const api={overview,installed,labels,KEY,LEGACY_KEY,MAX_NOTE,validate,createStore,parseImport,candidates,pick};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else window.__oledLibraryCore=api;
})();

(() => {
 'use strict';
 if(location.hostname!=='steamloopback.host')return;
 window.__oledLibraryTools?.stop();
 const core=window.__oledLibraryCore;if(!core)return;
 let storage;try{storage=localStorage;}catch{storage={getItem(){throw Error('Unavailable');},setItem(){throw Error('Unavailable');}};}
 const store=core.createStore(storage),drafts=new Map(),deletedNotes=new Map(),selectedNotes=new Map();
 let timer=null,observer=null,scheduled=null,stopped=false,signature='',dialog=null,dialogFeature='',returnFocus=null,seenCss=false,refreshAction=null,actionRoot=null,menu=null,dragged=null;
 const prefs=()=>window.__oledRefinements?.preferences||{};
 const enabled=()=>{const p=prefs();return !!(hasHome(p)||p.notesEnabled||p.statusEnabled);};
 const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 const button=(text,action)=>{const b=node('button','DialogButton oled-tools-button',text);b.type='button';b.onclick=action;return b;};
 const apps=()=>Array.from(window.opener?.appStore?.allApps||[]).filter(a=>a.app_type===1&&a.visible_in_game_list!==false&&!window.opener?.collectionStore?.BIsHidden?.(a.appid));
 const navigate=id=>window.opener?.SteamClient?.URL?.ExecuteSteamURL('steam://nav/games/details/'+id);
 const selected=()=>{const bar=document.querySelector('.InPage,._6Skb7ujdQCY-');let fiber=bar?.[Object.keys(bar).find(k=>k.startsWith('__reactFiber$'))];for(;fiber;fiber=fiber.return){const app=fiber.memoizedProps?.overview;if(app?.appid)return {bar,app};}return null;};
 const unmountAction=()=>{refreshAction=null;actionRoot?.unmount();actionRoot=null;};
 const clearDialog=()=>{unmountAction();dialog?.remove();dialog=null;dialogFeature='';if(returnFocus?.isConnected)returnFocus.focus();};
 function artwork(app,cls){
  const img=node('img',cls);img.alt='';img.loading='lazy';let urls=[];
  if(window.__oledHomeBanner?.heroURLs)urls.push(...window.__oledHomeBanner.heroURLs(window.opener,app));
  else {try{urls.push(window.opener.appDetailsStore.GetHeroImage?.(app)?.strHeroURL||window.opener.appDetailsStore.GetHeroImages(app).rgHeroImages[0]);}catch{}
  try{urls.push(...(window.opener.appDetailsStore.GetHeaderImages(app)||[]));}catch{}}
  let index=0;img.onerror=()=>{while(index<urls.length&&!urls[index])index++;if(index<urls.length)img.src=urls[index++];else {img.hidden=true;img.removeAttribute('src');}};img.onerror();return img;
 }
 function nativeAction(slot,app){
  unmountAction();const o=window.opener,fallback=()=>{slot.replaceChildren(button('View in Library',()=>{clearDialog();navigate(app.appid);}));};
  try{
   let req;if(!window.__oledHomeBanner?.actionType&&!o.webpackChunksteamui&&window.__oledHomeBanner?.actionFallback){refreshAction=window.__oledHomeBanner.actionFallback(slot,app,o);return;}
   if(!window.__oledHomeBanner?.actionType)o.webpackChunksteamui.push([['oled-picker-'+Date.now()],{},r=>req=r]);
   const id=req&&Object.keys(req.m).find(id=>{const s=String(req.m[id]);return s.includes('m_elActionButtonRef')&&s.includes('bShowStreamingSelector');});
   const Component=window.__oledHomeBanner?.actionType||(id&&req(id).aV),React=o.SP_REACT,DOM=o.SP_REACTDOM,home=document.querySelector('.LibraryHome,.-Jz-lDb1AVM-');
   let fiber=home?.[Object.keys(home).find(k=>k.startsWith('__reactFiber$'))];if(!Component||!fiber)throw Error('Native action unavailable');
   class Boundary extends React.Component{constructor(p){super(p);this.state={failed:false};}static getDerivedStateFromError(){return {failed:true};}render(){return this.state.failed?React.createElement('button',{onClick:()=>{clearDialog();navigate(app.appid);}},'View in Library'):this.props.children;}}
   let element=React.createElement(Boundary,null,React.createElement(Component,{overview:app,bShowStreamingSelector:true}));
   for(;fiber;fiber=fiber.return)if(fiber.tag===10)element=React.createElement(fiber.type,{value:fiber.memoizedProps.value},element);
   actionRoot=DOM.createRoot(slot);actionRoot.render(element);
  }catch{unmountAction();fallback();}
 }
 function closeMenu(){const target=menu?._returnFocus;menu?.remove();menu=null;if(target?.isConnected)target.focus();}
 function queueMenu(event,id,index,status,trigger){
  event.preventDefault();closeMenu();const m=node('div','oled-tools-menu');menu=m;m._returnFocus=trigger;m.setAttribute('role','menu');m.setAttribute('aria-label','Play Next actions');
  const act=(label,fn,disabled)=>{const b=button(label,()=>{closeMenu();change(fn,status);document.querySelector(`[data-oled-game="${id}"] .oled-tools-cover`)?.focus();});b.className='oled-menu-item';b.setAttribute('role','menuitem');b.disabled=disabled;m.append(b);};
  act('Move earlier',()=>store.move(id,-1),index===0);act('Move later',()=>store.move(id,1),index===store.data.queue.length-1);act('Remove from Play Next',()=>store.remove(id),false);
  document.body.append(m);const rect=trigger.getBoundingClientRect();m.style.left=Math.max(8,Math.min(event.clientX||rect.left,innerWidth-m.offsetWidth-8))+'px';m.style.top=Math.max(8,Math.min(event.clientY||rect.bottom,innerHeight-m.offsetHeight-8))+'px';
  m.onkeydown=e=>{const items=[...m.querySelectorAll('button:not(:disabled)')],i=items.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();closeMenu();}else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();items[e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus();}else if(e.key==='Tab')closeMenu();};m.querySelector('button:not(:disabled)')?.focus();
 }
 const dismissMenu=e=>{if(menu&&!menu.contains(e.target))closeMenu();};
 function modal(title,feature){
  clearDialog();returnFocus=document.activeElement;dialogFeature=feature;
  const d=node('dialog','oled-tools-dialog');dialog=d;d.setAttribute('aria-labelledby','oled-tools-title');
  const head=node('div','oled-tools-heading'),h=node('h2',null,title);h.id='oled-tools-title';head.append(h,button('Done',()=>clearDialog()));d.append(head);
  d.addEventListener('cancel',e=>{e.preventDefault();clearDialog();});document.body.append(d);d.showModal();return d;
 }
 const message=(parent)=>{const e=node('p','oled-tools-status');e.setAttribute('role','status');parent.append(e);return e;};
 function change(fn,status){try{fn();signature='';render();if(prefs().banner&&prefs().bannerNote)window.__oledHomeBanner?.refresh();if(status)status.textContent='Saved locally.';return true;}catch(e){if(status)status.textContent=e.message;return false;}}
 function addDialog(){
  if(!prefs().queueEnabled)return;
  const d=modal('Add to Play Next','queueEnabled'),search=node('input');search.type='search';search.placeholder='Search your library';search.setAttribute('aria-label','Search your library');
  const list=node('div','oled-tools-results'),status=message(d);d.append(search,list);
  function fill(){list.replaceChildren();const queue=store.data.queue,all=apps().filter(a=>!queue.includes(a.appid)&&String(a.display_name).toLowerCase().includes(search.value.toLowerCase())).sort((a,b)=>String(a.display_name).localeCompare(String(b.display_name)));
   status.textContent=store.error||(!all.length?'No matching games.':all.length>100?'Showing the first 100 matches. Type to narrow the list.':'');
   for(const app of all.slice(0,100)){const row=node('div','oled-tools-result');row.append(node('span',null,app.display_name),button('Add',()=>{if(change(()=>store.add(app.appid),status)){fill();status.textContent=app.display_name+' added.';}}));list.append(row);}
  }search.oninput=fill;fill();search.focus();
 }
 function picker(){
  if(!prefs().pickerEnabled)return;
  const d=modal('Help me choose','pickerEnabled'),filters={installed:false,unplayed:false,queued:false};
  d.classList.add('oled-picker');
  const options=node('div','oled-tools-filters'),result=node('div','oled-tools-pick'),status=message(d),controls=node('div','oled-pick-controls');
  let last=null;
  const roll=button('Pick a game',()=>choose());roll.classList.add('oled-primary');
  const choose=()=>{
   const data=store.data,pool=core.candidates(apps(),filters,data.queue),app=core.pick(pool,last);
   unmountAction();result.replaceChildren();
   if(!app){status.textContent='No games match. Try turning off a filter.';roll.disabled=true;roll.textContent='Pick another';return;}
   roll.disabled=pool.length===1;roll.textContent=roll.disabled?'Only match':'Pick another';last=app.appid;
   status.textContent=pool.length===1?'1 matching game':pool.length.toLocaleString()+' matching games';
   const hero=node('div','oled-pick-hero'),open=button('',()=>{clearDialog();navigate(app.appid);});
   open.className='oled-pick-open';open.setAttribute('aria-label','Open '+app.display_name+' in Library');
   const meta=[core.installed(app)?'Installed':'',app.minutes_playtime_forever?(app.minutes_playtime_forever/60).toFixed(1)+' h played':app.rt_last_time_played?'Played':'Never played',prefs().queueEnabled&&data.queue.includes(app.appid)?'In Play Next':''].filter(Boolean);
   open.append(node('h3',null,app.display_name),node('span',null,meta.join(' · ')));
   hero.append(artwork(app,'oled-tools-pick-art'),open);
   const action=node('div','oled-tools-native-action'),bar=node('div','oled-pick-bar');bar.append(action);result.append(hero,bar);nativeAction(action,app);
   if(prefs().queueEnabled&&!data.queue.includes(app.appid)){
    const add=button('Add to Play Next',()=>{if(change(()=>store.add(app.appid),status)){add.disabled=true;add.textContent='In Play Next';}});bar.append(add);
   }
  };
  for(const [key,label] of [['installed','Installed on a device'],['unplayed','Never played'],['queued','In Play Next']]){
   if(key==='queued'&&!prefs().queueEnabled)continue;
   const l=node('label'),input=node('input');input.type='checkbox';input.onchange=()=>{filters[key]=input.checked;last=null;choose();};l.append(input,document.createTextNode(label));options.append(l);
  }
  controls.append(status,roll);d.append(options,result,controls);choose();
 }
 function notes(app,openID){
  if(!prefs().notesEnabled)return;
  const d=modal('Notebook · '+app.display_name,'notesEnabled');d.classList.add('oled-notebook');
  d.querySelector('.oled-tools-heading').prepend(artwork(app,'oled-notes-thumb'));
  if(!drafts.has(app.appid))drafts.set(app.appid,new Map());const gameDrafts=drafts.get(app.appid);
  const status=message(d),toolbar=node('div','oled-notebook-toolbar'),search=node('input'),layout=node('div','oled-notebook-layout'),list=node('div','oled-notebook-list'),editor=node('div','oled-notebook-editor');
  search.type='search';search.placeholder='Search this notebook';search.setAttribute('aria-label','Search game notes');list.setAttribute('aria-label','Saved notes');
  const title=node('input','oled-note-title'),text=node('textarea','oled-tools-notes'),dates=node('p','oled-tools-hint'),count=node('p','oled-tools-hint'),actions=node('div','oled-notebook-toolbar');
  title.maxLength=120;title.placeholder='Note title';title.setAttribute('aria-label','Note title');text.maxLength=core.MAX_NOTE;text.setAttribute('aria-label','Personal notes for '+app.display_name);text.placeholder='Where did you leave off?';
  let current=null;
  let saved=store.data.notes[app.appid]||[];
  const refreshNotes=()=>{saved=store.data.notes[app.appid]||[];};d.onNotesReload=()=>{refreshNotes();fill();};
  const entries=()=>{const all=new Map(saved.map(n=>[n.id,n]));for(const [id,n] of gameDrafts)all.set(id,n);return [...all.values()].sort((a,b)=>b.updated-a.updated);};
  const date=t=>new Date(t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
  function fill(){list.replaceChildren();const q=search.value.trim().toLowerCase(),all=entries(),matches=all.filter(n=>(n.title+' '+n.text).toLowerCase().includes(q));for(const n of matches){const b=button('',()=>select(n.id));b.className='oled-note-entry';b.setAttribute('aria-pressed',String(n.id===current?.id));b.append(node('strong',null,n.title||'Untitled note'),node('span','oled-excerpt',n.text.slice(0,85).replace(/\s+/g,' ').trim()),node('span',null,gameDrafts.has(n.id)?'Unsaved draft':n.updated?date(n.updated):'From your previous notes'));list.append(b);}if(!matches.length)list.append(node('p','oled-tools-hint',q?'No matching notes.':'No saved notes yet.'));undo.hidden=!(deletedNotes.get(app.appid)?.length);}
  function select(id){const n=entries().find(n=>n.id===id);if(!n)return;current={...n};selectedNotes.set(app.appid,id);title.value=n.title;text.value=n.text;dates.textContent=n.created?gameDrafts.has(id)?'Draft':'Edited '+date(n.updated):'Original date unavailable (preserved from the previous version).';count.textContent=`${n.text.length.toLocaleString()} / 20,000 characters`;status.textContent=store.error||(gameDrafts.has(id)?'Unsaved draft. Choose Save note.':'Saved locally.');fill();}
  function fresh(){if(current&&gameDrafts.has(current.id)&&!current.text&&!current.title){title.focus();return;}const now=Date.now(),n={id:'note-'+Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16)).join('-'),title:'',text:'',created:now,updated:now};gameDrafts.set(n.id,n);search.value='';select(n.id);title.focus();}
  const undo=button('Undo deletion',()=>{const stack=deletedNotes.get(app.appid)||[],n=stack.at(-1);if(!n)return;if(change(()=>store.saveNote(app.appid,n),status)){refreshNotes();if(current&&!current.title&&!current.text)gameDrafts.delete(current.id);stack.pop();search.value='';select(n.id);status.textContent='Note restored.';fill();}});
  const save=button('Save note',()=>{if(!current)return;const n={...current,title:title.value.trim()||'Untitled note',text:text.value,updated:Math.max(Date.now(),current.updated)};if(change(()=>store.saveNote(app.appid,n),status)){refreshNotes();gameDrafts.delete(n.id);select(n.id);status.textContent='Saved locally.';}});
  const remove=button('Delete note',()=>{if(!current)return;const n={...current,title:title.value,text:text.value};if(change(()=>store.deleteNote(app.appid,n.id),status)){const stack=deletedNotes.get(app.appid)||[];stack.push(n);deletedNotes.set(app.appid,stack);refreshNotes();gameDrafts.delete(n.id);const next=entries()[0];if(next)select(next.id);else fresh();status.textContent='Note deleted. Undo is available until Steam closes.';fill();}});
  const edit=()=>{if(!current)return;current={...current,title:title.value,text:text.value};gameDrafts.set(current.id,{...current});count.textContent=`${text.value.length.toLocaleString()} / 20,000 characters`;dates.textContent='Draft';status.textContent='Unsaved changes';const active=list.querySelector('[aria-pressed=true]');if(!active||search.value)fill();else{active.querySelector('strong').textContent=current.title||'Untitled note';active.querySelector('.oled-excerpt').textContent=current.text.slice(0,85);active.lastChild.textContent='Unsaved draft';}};title.oninput=edit;text.oninput=edit;search.oninput=fill;
  const add=button('New note',fresh);save.classList.add('oled-primary');remove.classList.add('oled-delete');
  toolbar.append(search,add,undo);actions.append(remove,count,save);editor.append(title,dates,text,actions);
  const sidebar=node('div','oled-notes-sidebar');sidebar.append(toolbar,list);layout.append(sidebar,editor);
  const footer=node('div','oled-notes-footer');footer.append(status,node('span',null,'Ctrl + S to save on this PC'));
  d.append(layout,footer);
  d.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save.click();}});
  const first=openID||selectedNotes.get(app.appid)||entries()[0]?.id;if(first&&entries().some(n=>n.id===first))select(first);else fresh();
 }
 function backup(){
  const d=modal('Queue & notes backup','backup'),area=node('textarea','oled-tools-notes');area.setAttribute('aria-label','Library backup JSON');area.spellcheck=false;let reviewed=null;
   const status=message(d),replace=button('Replace library data',()=>{try{if(!reviewed||reviewed!==area.value)throw Error('Review this backup first.');store.importText(area.value);drafts.clear();deletedNotes.clear();selectedNotes.clear();signature='';render();status.textContent='Library data imported.';replace.disabled=true;reviewed=null;}catch(e){status.textContent=e.message;}});replace.disabled=true;
  area.oninput=()=>{reviewed=null;replace.disabled=true;};
  d.append(node('p',null,'Backups contain your game IDs and note text. Keep a copy somewhere safe. Import replaces the saved queue, notes, statuses and Quick Sessions. It does not change feature switches.'),area,
   button('Export to text',()=>{try{area.value=store.exportText();reviewed=null;replace.disabled=true;area.focus();area.select();status.textContent=store.error||'Copy this text to a file to keep a backup.';}catch(e){status.textContent=e.message;}}),
   button('Review import',()=>{try{const data=core.parseImport(area.value);reviewed=area.value;replace.disabled=false;status.textContent=`Replace current data with ${data.queue.length} queued games and ${Object.values(data.notes).reduce((sum,n)=>sum+n.length,0)} notes, ${Object.keys(data.statuses||{}).length} statuses and ${Object.keys(data.quick||{}).length} quick games? Export first if you want to keep it.`;}catch(e){status.textContent=e.message;replace.disabled=true;}}),replace);
 }
 const titles={resume:'Continue Where You Left Off',almost:'Almost Completed',forgotten:'Forgotten Gems',unplayed:'Never Played',updated:'Recently Updated',quick:'Quick Sessions',statusShelf:'Game status'};
 const hasHome=p=>p.dashboard||p.queueEnabled||p.pickerEnabled||Object.keys(titles).some(k=>p[k]&&(k!=='statusShelf'||p.statusEnabled));
 let statusFilter='',snapshot=null,checked=0,homeSeen=null;
 function palette(e){
  if(e.defaultPrevented||e.isComposing||e.target?.isContentEditable||e.target?.closest?.('input,textarea,select,[role=textbox]')||!e.ctrlKey||e.repeat||e.shiftKey||e.altKey||e.key.toLowerCase()!=='k'||!prefs().palette||document.querySelector('dialog[open]')||!document.querySelector('.LibraryHome,.Library,.-Jz-lDb1AVM-,.InPage,._6Skb7ujdQCY-,.GameList'))return;
  e.preventDefault();e.stopPropagation();
  const d=modal('Search Library','palette'),field=node('input'),list=node('div','oled-search-results'),data=store.data,p=prefs(),all=apps().sort((a,b)=>(b.rt_last_time_played||0)-(a.rt_last_time_played||0)),byID=new Map(all.map(a=>[a.appid,a]));
  d.id='oled-palette';
  const commands=[],add=(title,go,kind='Shortcut',app=null,extra='')=>commands.push({title,go,kind,app,query:[title,kind,extra].join(' ').toLowerCase()});
  add('OLED settings',()=>window.__oledRefinements.open());
  for(const [label,path] of [['Downloads','open/downloads'],['Storage','settings/storage'],['Steam Settings','settings']])add(label,()=>window.opener.SteamClient.URL.ExecuteSteamURL('steam://'+path));
  if(p.pickerEnabled)add('Help me choose',picker);
  if(p.queueEnabled)add('Add to Play Next',addDialog);
  for(const a of all){
   const kind=[core.installed(a)?'Installed':'',p.queueEnabled&&data.queue.includes(a.appid)?'Play Next':''].filter(Boolean).join(' · ')||'Game';
   add(a.display_name,()=>navigate(a.appid),kind,a,p.statusEnabled?data.statuses?.[a.appid]||'':'');
  }
  if(p.notesEnabled)for(const [id,entries] of Object.entries(data.notes)){
   const app=byID.get(+id);if(app)for(const n of entries)add(n.title+' · '+app.display_name,()=>notes(app,n.id),'Note',null,n.text);
  }
  const head=d.querySelector('.oled-tools-heading'),done=head.querySelector('button');
  done.textContent='Esc';done.setAttribute('aria-label','Close search');
  field.type='search';field.placeholder='Search games, notes and shortcuts';field.setAttribute('aria-label','Search Library');
  field.setAttribute('role','combobox');field.setAttribute('aria-controls','oled-matches');field.setAttribute('aria-expanded','true');
  list.id='oled-matches';list.setAttribute('role','listbox');list.setAttribute('aria-label','Results');
  const foot=node('div','oled-keys');
  head.insertBefore(field,done);d.append(list,foot);let index=0;
  function highlight(scroll=true){
   for(const [i,b] of [...list.children].entries()){
    b.classList.toggle('current',i===index);b.setAttribute('aria-selected',String(i===index));
   }
   const active=list.children[index];
   if(active){field.setAttribute('aria-activedescendant',active.id);if(scroll)active.scrollIntoView({block:'nearest'});}
   else field.removeAttribute('aria-activedescendant');
  }
  field.oninput=()=>{
   const query=field.value.trim().toLowerCase(),words=query.split(/\s+/);index=0;list.replaceChildren();list.scrollTop=0;
   const matches=query?commands.filter(c=>words.every(w=>c.query.includes(w))):commands.filter(c=>c.kind!=='Note').slice(0,9);
   if(query){
    const rank=c=>c.title.toLowerCase()===query?0:c.title.toLowerCase().startsWith(query)?1:c.title.toLowerCase().includes(query)?2:3;
    matches.sort((a,b)=>rank(a)-rank(b));
   }
   for(const [i,cmd] of matches.slice(0,60).entries()){
    const b=node('button','oled-hit');b.type='button';b.id='oled-hit-'+i;b.tabIndex=-1;b.setAttribute('role','option');
    b.onclick=()=>{clearDialog();cmd.go();};b.onpointermove=()=>{if(index!==i){index=i;highlight(false);}};
    const icon=node('span','oled-hit-icon',cmd.app?'':cmd.kind==='Note'?'✎':'↗');
    if(cmd.app)icon.append(artwork(cmd.app,'oled-hit-art'));
    b.append(icon,node('span','oled-hit-title',cmd.title),node('small',null,cmd.kind));b.title=cmd.title;list.append(b);
   }
   if(!list.children.length)list.textContent='No matches. Try a game title or shortcut.';
   foot.textContent=matches.length>60?'Showing 60 results · Type more to narrow the list':'↑ ↓  Navigate      Enter  Open      Esc  Close';
   highlight();
  };
  field.onkeydown=ev=>{
   if(ev.isComposing)return;if(ev.key==='Escape'){ev.preventDefault();clearDialog();return;}
   const n=list.children.length;if(!n)return;
   if(ev.key==='Enter'){ev.preventDefault();list.children[index].click();}
   if(['ArrowUp','ArrowDown'].includes(ev.key)){ev.preventDefault();index=(index+n+(ev.key==='ArrowUp'?-1:1))%n;highlight();}
  };
  field.oninput();field.focus();
 }

 function badge(cover,id,p,data){
  if(p.statusEnabled&&p.badges&&data.statuses?.[id])cover.append(node('span','oled-badge',data.statuses[id]));
 }
 const shelfResize=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{for(const {target} of entries)target.onscroll?.();}):null;
 function extra(box,p,data,all,summary){
  const {rows,stats:s}=summary;
  if(p.dashboard&&all.length){
   const panel=node('div','oled-overview');
   const item=(label,value,hint='')=>{
    const cell=node('div','oled-stat');cell.title=hint||String(value);
    cell.append(node('small',null,label),node('strong',null,value));panel.append(cell);return cell;
   };
   const hours=m=>(m/60).toLocaleString(undefined,{maximumFractionDigits:1})+' h';
   item('Games',all.length);item('Playtime',hours(s.minutes));
   if(s.hasRecent)item('Last two weeks',hours(s.recent));
   item('Never played',Math.round(100*(all.length-s.played)/all.length)+'%');
   if(s.sizes)item('On disk',(s.disk/1073741824).toFixed(1)+' GiB');
   if(s.known){
    const hint='Based on progress available for '+s.known+' of '+all.length+' games';
    item('Achievements',s.have+' / '+s.total,hint);
    item('Perfect games',s.finished+' / '+s.known,hint);
   }
   if(s.leader)item('Most played · '+hours(s.leader.minutes_playtime_forever),s.leader.display_name).classList.add('oled-leader');
   box.prepend(panel);
  }
  for(const key of p.shelfOrder.split(',')){
   const group=rows[key];if(!group?.length)continue;
   const wrap=node('section','oled-smart'),head=node('div','oled-tools-heading'),track=node('div','oled-track'),count=node('small','oled-shelf-count');
   head.append(node('h2',null,titles[key]),count);wrap.append(head,track);box.append(wrap);
   let items,offset;
   const buttons=[-1,1].map(dir=>{
    const b=button('',()=>{
     const unit=(track.firstElementChild?.offsetWidth||150)+16;
     track.scrollBy({left:dir*unit*Math.max(1,Math.floor((track.clientWidth+16)/unit)),behavior:p.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'auto'});
    });
    b.className='oled-page-arrow';b.setAttribute('aria-label',(dir<0?'Previous ':'Next ')+titles[key]);return b;
   });
   function update(){
    if(!wrap.isConnected)return;
    buttons[0].disabled=track.scrollLeft<2;
    buttons[1].disabled=track.scrollWidth-track.clientWidth-track.scrollLeft<2;
   }
   function fill(reset){
    if(reset){track.replaceChildren();offset=0;items=key==='statusShelf'&&statusFilter?group.filter(a=>data.statuses[a.appid]===statusFilter):group;count.textContent=String(items.length);}
    for(const a of items.slice(offset,offset+24)){
     const b=button('',()=>navigate(a.appid));b.className='oled-tools-cover';b.title=a.display_name;b.setAttribute('aria-label',a.display_name);
     const img=node('img','oled-tools-cover-art'),store=window.opener?.appStore,urls=[];
     img.alt='';img.loading='lazy';img.decoding='async';
     for(const method of ['GetCustomVerticalCapsuleURLs','GetCachedVerticalCapsuleURL','GetVerticalCapsuleURLForApp','GetPregeneratedVerticalCapsuleForApp']){
      try{if(method==='GetCustomVerticalCapsuleURLs'&&!a.rt_custom_image_mtime)continue;
       for(const url of [store?.[method]?.(a)].flat())if(typeof url==='string'&&url&&!urls.includes(url))urls.push(url);
      }catch{}
     }
     img.onload=()=>b.classList.add('has-capsule');
     img.onerror=()=>{if(urls.length)img.src=urls.shift();else img.replaceWith(artwork(a,'oled-tools-cover-art'));};
     b.append(img,node('span','oled-tools-game-name',a.display_name));badge(b,a.appid,p,data);track.append(b);img.onerror();
    }
    offset+=24;
    if(!items.length)track.textContent='No games with this status yet.';
    if(reset)track.scrollLeft=0;
    requestAnimationFrame(update);
   }
   if(key==='statusShelf'){
    const filter=node('select');filter.setAttribute('aria-label','Filter game status');
    for(const label of ['',...core.labels])filter.add(new Option(label||'All statuses',label));
    filter.value=statusFilter;filter.onchange=()=>{statusFilter=filter.value;fill(true);};head.append(filter);
   }
   head.append(...buttons);
   track.onscroll=()=>{if(offset<items.length&&track.scrollLeft+track.clientWidth*2>=track.scrollWidth)fill(false);update();};
   track.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();(e.key==='ArrowLeft'?e.target.previousElementSibling:e.target.nextElementSibling)?.focus();
   };
   fill(true);shelfResize?.observe(track);
  }
 }

 function markControls(box,game,p,data,status){
  const id=game.app.appid;
  if(p.statusEnabled){
   const select=node('select');select.setAttribute('aria-label','Game status');
   for(const label of ['',...core.labels])select.add(new Option(label||'Set game status',label));
   select.value=data.statuses?.[id]||'';
   select.onchange=()=>{if(!change(()=>store.mark('statuses',id,select.value),status))select.value=data.statuses?.[id]||'';};box.append(select);
  }
  if(p.quick)box.append(button(data.quick?.[id]?'Remove from Quick Sessions':'Add to Quick Sessions',()=>change(()=>store.mark('quick',id,!data.quick?.[id]),status)));
 }
 function render(){
  if(stopped||document.hidden||!enabled())return;
  refreshAction?.();if(prefs().pickerEnabled)window.__oledHomeBanner?.rememberAction?.();
  const cssPresent=getComputedStyle(document.documentElement).getPropertyValue('--oled-tools-enabled').trim()==='1';
  if(seenCss&&!cssPresent){stop();return;}if(cssPresent)seenCss=true;
  const p=prefs(),home=document.querySelector('.LibraryHome,.-Jz-lDb1AVM-'),game=selected();
  if((!home||!hasHome(p))&&(!game||!(p.queueEnabled||p.notesEnabled||p.statusEnabled||p.quick))){homeSeen=null;signature='';shelfResize?.disconnect();document.getElementById('oled-library-tools')?.remove();document.getElementById('oled-game-tools')?.remove();return;}
  if(!snapshot||!signature||homeSeen!==home||home&&Date.now()-checked>30000||snapshot.game!==game?.app.appid){
   // A game's play bar already supplies the overview. Never scan the library to draw it.
   const current=game?.app;
   const valid=current&&current.app_type===1&&current.visible_in_game_list!==false&&!window.opener?.collectionStore?.BIsHidden?.(current.appid);
   const needRows=home&&(p.dashboard||Object.keys(titles).some(k=>p[k]&&(k!=='statusShelf'||p.statusEnabled)));
   const all=home&&(needRows||p.queueEnabled)?apps():valid?[current]:[],data=store.data,map=new Map(all.map(a=>[a.appid,a]));
   const summary=needRows?core.overview(all,id=>window.opener.appDetailsStore?.GetAppDetails(id),data,p):null;
   snapshot={all,data,map,summary,game:game?.app.appid};checked=Date.now();homeSeen=home;
   snapshot.key=JSON.stringify([!!home,game?.app.appid,data.queue.map(id=>map.get(id)?.display_name),all.length,summary&&Object.values(summary.rows).map(row=>row.map(a=>a.appid)),summary&&{...summary.stats,leader:summary.stats.leader?.appid}]);
  }
  const {all,data,map,summary,key:sig}=snapshot;
  if(sig===signature&&(!home||!hasHome(p)||document.getElementById('oled-library-tools'))&&(!game||!(p.queueEnabled||p.notesEnabled||p.statusEnabled||p.quick)||document.getElementById('oled-game-tools')))return;
  signature=sig;closeMenu();shelfResize?.disconnect();document.getElementById('oled-library-tools')?.remove();document.getElementById('oled-game-tools')?.remove();document.getElementById('oled-picker-action')?.remove();
  if(home&&hasHome(p)){
   const box=node('section','oled-library-tools');box.id='oled-library-tools';box.setAttribute('aria-label','Library tools');const head=node('div','oled-tools-heading');if(p.queueEnabled)head.append(node('h2',null,'Play Next'));
   if(p.queueEnabled)head.append(button('Add game',addDialog));if(p.pickerEnabled){const pick=button('Help me choose',picker);pick.id='oled-picker-action';head.append(pick);}box.append(head);const status=message(box);
   if(store.error)status.textContent=store.error;
   if(p.queueEnabled){const list=node('ol','oled-tools-queue');for(const [index,id] of store.data.queue.entries()){
    const app=map.get(id),row=node('li','oled-tools-queue-item');row.dataset.oledGame=id;row.draggable=true;
    const cover=button('',()=>{if(app)navigate(id);});cover.className='oled-tools-cover';cover.setAttribute('aria-label',app?'View '+app.display_name:'Unavailable or hidden game');if(app)cover.append(artwork(app,'oled-tools-cover-art'));cover.append(node('span','oled-tools-game-name',app?.display_name||'Unavailable or hidden game'));
    badge(cover,id,p,data);const more=button('•••',e=>queueMenu(e,id,index,status,more));more.className='oled-tools-more';more.setAttribute('aria-label','Actions for '+(app?.display_name||'unavailable game'));more.setAttribute('aria-haspopup','menu');row.append(cover,more);
    row.oncontextmenu=e=>queueMenu(e,id,index,status,cover);cover.onkeydown=e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))queueMenu(e,id,index,status,cover);else if(e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(()=>store.move(id,e.key==='ArrowLeft'?-1:1),status);document.querySelector(`[data-oled-game="${id}"] .oled-tools-cover`)?.focus();}else if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();(e.key==='ArrowLeft'?row.previousElementSibling:row.nextElementSibling)?.querySelector('.oled-tools-cover')?.focus();}};
    row.ondragstart=e=>{dragged=id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(id));row.classList.add('is-dragging');};row.ondragend=()=>{dragged=null;row.classList.remove('is-dragging');document.querySelectorAll('.oled-drop-target').forEach(e=>e.classList.remove('oled-drop-target'));};row.ondragover=e=>{if(dragged!==null){e.preventDefault();e.dataTransfer.dropEffect='move';row.classList.add('oled-drop-target');}};row.ondragleave=()=>row.classList.remove('oled-drop-target');row.ondrop=e=>{e.preventDefault();if(dragged!==null)change(()=>store.moveTo(dragged,index),status);dragged=null;};list.append(row);
   }box.append(list);if(!store.data.queue.length)box.append(node('p','oled-tools-hint','Your next adventure starts here. Add a few games you want to play.'));}
   if(summary)extra(box,p,data,all,summary);
   const anchor=home.closest('.Body.InnerContainer')||home.parentElement,hero=anchor.querySelector('#oled-continue');if(hero&&p.bannerPosition!=='below')hero.after(box);else anchor.prepend(box);
  }
  if(game&&(p.queueEnabled||p.notesEnabled||p.statusEnabled||p.quick)&&map.has(game.app.appid)){
   const box=node('div','oled-game-tools');box.id='oled-game-tools';box.setAttribute('aria-label','Game tools');const status=message(box);
   markControls(box,game,p,data,status);
   if(p.queueEnabled){const queued=store.data.queue.includes(game.app.appid);box.append(button(queued?'Remove from Play Next':'Add to Play Next',()=>change(()=>queued?store.remove(game.app.appid):store.add(game.app.appid),status)));}
   if(p.notesEnabled){const saved=store.data.notes[game.app.appid]||[];box.append(button('Personal notes',()=>notes(game.app)));if(p.notesPreview&&saved.length){const latest=[...saved].sort((a,b)=>b.updated-a.updated)[0],preview=button('',()=>notes(game.app,latest.id));preview.className='oled-note-preview';preview.append(node('span','oled-tools-hint','Where I left off'),node('strong',null,latest.title),node('span',null,latest.text.slice(0,180)+(latest.text.length>180?'…':'')));box.append(preview);}}game.bar.after(box);
  }
 }
 const safeRender=()=>{try{
  render();
  const active=!document.hidden&&!stopped&&enabled()&&homeSeen;
  if(active&&timer===null)timer=setInterval(safeRender,15000);
  if(!active&&timer!==null){clearInterval(timer);timer=null;}
 }catch(e){console.warn('[STEAM OLED] Library tools unavailable',e);}};
 const pause=()=>{clearInterval(timer);timer=null;cancelAnimationFrame(scheduled);scheduled=null;observer?.disconnect();observer=null;};
 function sync(){
  const p=prefs();
  if(p.queueEnabled&&!document.hidden)document.addEventListener('pointerdown',dismissMenu,true);else {document.removeEventListener('pointerdown',dismissMenu,true);closeMenu();}
  if(p.palette&&!document.hidden)document.addEventListener('keydown',palette,true);else document.removeEventListener('keydown',palette,true);
  const key=JSON.stringify([p.queueEnabled,p.pickerEnabled,p.notesEnabled,p.notesPreview,p.dashboard,p.statusEnabled,p.badges,p.shelfOrder,p.bannerPosition,...Object.keys(titles).map(k=>p[k])]);
  if(dialogFeature==='palette'&&!p.palette)clearDialog();
  if(sync.key===key&&sync.hidden===document.hidden)return;sync.key=key;sync.hidden=document.hidden;
  pause();
  if(sync.options!==key){signature='';snapshot=null;sync.options=key;}
  else if(!document.hidden)checked=0;
  if(dialogFeature&&dialogFeature!=='backup'&&!p[dialogFeature])clearDialog();
  if(!enabled()){closeMenu();shelfResize?.disconnect();document.getElementById('oled-library-tools')?.remove();document.getElementById('oled-game-tools')?.remove();return;}
  if(document.hidden||stopped)return;
  safeRender();
  observer=new MutationObserver(records=>{if(records.every(r=>r.target.closest?.('.oled-library-tools,.oled-game-tools,.oled-tools-dialog,#oled-continue,#oled-settings-dialog,#oled-welcome,#oled-release-countdown')))return;if(homeSeen?.isConnected&&document.getElementById('oled-library-tools'))return;
   if(!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=null;
    safeRender();
   });});
  observer.observe(document.body,{childList:true,subtree:true});
 }
 const storageChanged=e=>{if(e.key!==core.KEY&&e.key!==null)return;store.reload();dialog?.onNotesReload?.();signature='';safeRender();};
 const stop=()=>{stopped=true;pause();snapshot=null;document.removeEventListener("keydown",palette,true);clearDialog();closeMenu();document.removeEventListener('pointerdown',dismissMenu,true);shelfResize?.disconnect();document.getElementById('oled-library-tools')?.remove();document.getElementById('oled-game-tools')?.remove();window.removeEventListener('oled-preferences-changed',sync);window.removeEventListener('storage',storageChanged);document.removeEventListener('visibilitychange',sync);window.removeEventListener('pagehide',stop);};
 window.__oledLibraryTools={stop,backup,latest:id=>prefs().notesEnabled?store.latest(id):null,get status(){return {active:enabled(),polling:timer!==null,error:store.error};}};
 window.addEventListener('oled-preferences-changed',sync);window.addEventListener('storage',storageChanged);document.addEventListener('visibilitychange',sync);window.addEventListener('pagehide',stop,{once:true});sync();
})();

