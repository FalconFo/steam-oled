(() => {
 'use strict';
 const KEY='steam-oled-library-tools-v2',LEGACY_KEY='steam-oled-library-tools-v1',MAX_QUEUE=100,MAX_NOTE=20000;
 const validID=id=>Number.isSafeInteger(id)&&id>0&&id<=4294967295;
 const empty=()=>({version:2,queue:[],notes:{}});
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
  return {version:2,queue:[...value.queue],notes};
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
 const api={KEY,LEGACY_KEY,MAX_NOTE,validate,createStore,parseImport,candidates,pick};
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
 const enabled=()=>{const p=prefs();return !!(p.queueEnabled||p.pickerEnabled||p.notesEnabled);};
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
 const dismissMenu=e=>{if(menu&&!menu.contains(e.target))closeMenu();};document.addEventListener('pointerdown',dismissMenu,true);
 function modal(title,feature){
  clearDialog();returnFocus=document.activeElement;dialogFeature=feature;
  const d=node('dialog','oled-tools-dialog');dialog=d;d.setAttribute('aria-labelledby','oled-tools-title');
  const head=node('div','oled-tools-heading'),h=node('h2',null,title);h.id='oled-tools-title';head.append(h,button('Done',()=>clearDialog()));d.append(head);
  d.addEventListener('cancel',e=>{e.preventDefault();clearDialog();});document.body.append(d);d.showModal();return d;
 }
 const message=(parent)=>{const e=node('p','oled-tools-status');e.setAttribute('role','status');parent.append(e);return e;};
 function change(fn,status){try{fn();signature='';render();if(status)status.textContent='Saved locally.';return true;}catch(e){if(status)status.textContent=e.message;return false;}}
 function addDialog(){
  if(!prefs().queueEnabled)return;
  const d=modal('Add to Play Next','queueEnabled'),search=node('input');search.type='search';search.placeholder='Search your library';search.setAttribute('aria-label','Search your library');
  const list=node('div','oled-tools-results'),status=message(d);d.append(search,list);
  function fill(){list.replaceChildren();const all=apps().filter(a=>!store.data.queue.includes(a.appid)&&String(a.display_name).toLowerCase().includes(search.value.toLowerCase())).sort((a,b)=>String(a.display_name).localeCompare(String(b.display_name)));
   status.textContent=store.error||(!all.length?'No matching games.':all.length>100?'Showing the first 100 matches. Type to narrow the list.':'');
   for(const app of all.slice(0,100)){const row=node('div','oled-tools-result');row.append(node('span',null,app.display_name),button('Add',()=>{if(change(()=>store.add(app.appid),status)){fill();status.textContent=app.display_name+' added.';}}));list.append(row);}
  }search.oninput=fill;fill();search.focus();
 }
 function picker(){
  if(!prefs().pickerEnabled)return;
  const d=modal('Help me choose','pickerEnabled'),filters={installed:false,unplayed:false,queued:false},options=node('div','oled-tools-filters'),result=node('div','oled-tools-pick'),status=message(d);let last=null;
  for(const [key,label] of [['installed','Installed on a device'],['unplayed','Never played'],['queued','In Play Next']]){const l=node('label'),input=node('input');input.type='checkbox';input.onchange=()=>{filters[key]=input.checked;last=null;unmountAction();result.replaceChildren();status.textContent='Filters changed. Pick a game to continue.';};l.append(input,document.createTextNode(label));options.append(l);}
  const choose=()=>{const pool=core.candidates(apps(),filters,store.data.queue),app=core.pick(pool,last);unmountAction();result.replaceChildren();if(!app){status.textContent='No games match. Try turning off a filter.';return;}last=app.appid;status.textContent=`Chosen from ${pool.length} eligible game${pool.length===1?'':'s'}.`;
   const action=node('div','oled-tools-native-action');result.append(artwork(app,'oled-tools-pick-art'),node('h3',null,app.display_name),action);nativeAction(action,app);
   if(prefs().queueEnabled&&!store.data.queue.includes(app.appid)){const add=button('Add to Play Next',()=>{if(change(()=>store.add(app.appid),status)){add.disabled=true;add.textContent='Added';}});result.append(add);}
  };
  d.append(options,button('Pick a game',choose),result);choose();
 }
 function notes(app,openID){
  if(!prefs().notesEnabled)return;
  const d=modal('Notebook · '+app.display_name,'notesEnabled');d.classList.add('oled-notebook');
  if(!drafts.has(app.appid))drafts.set(app.appid,new Map());const gameDrafts=drafts.get(app.appid);
  const status=message(d),toolbar=node('div','oled-notebook-toolbar'),search=node('input'),layout=node('div','oled-notebook-layout'),list=node('div','oled-notebook-list'),editor=node('div','oled-notebook-editor');
  search.type='search';search.placeholder='Search this notebook';search.setAttribute('aria-label','Search game notes');list.setAttribute('aria-label','Saved notes');
  const title=node('input','oled-note-title'),text=node('textarea','oled-tools-notes'),dates=node('p','oled-tools-hint'),count=node('p','oled-tools-hint'),actions=node('div','oled-notebook-toolbar');
  title.maxLength=120;title.placeholder='Note title';title.setAttribute('aria-label','Note title');text.maxLength=core.MAX_NOTE;text.setAttribute('aria-label','Personal notes for '+app.display_name);text.placeholder='Where did you leave off?';
  let current=null;
  const entries=()=>{const all=new Map((store.data.notes[app.appid]||[]).map(n=>[n.id,n]));for(const [id,n] of gameDrafts)all.set(id,n);return [...all.values()].sort((a,b)=>b.updated-a.updated);};
  const date=t=>new Date(t).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
  function fill(){list.replaceChildren();const q=search.value.trim().toLowerCase(),all=entries(),matches=all.filter(n=>(n.title+' '+n.text).toLowerCase().includes(q));for(const n of matches){const b=button('',()=>select(n.id));b.className='oled-note-entry';b.setAttribute('aria-pressed',String(n.id===current?.id));b.append(node('strong',null,n.title||'Untitled note'),node('span',null,gameDrafts.has(n.id)?'Unsaved draft':n.updated?date(n.updated):'From your previous notes'));list.append(b);}if(!matches.length)list.append(node('p','oled-tools-hint',q?'No matching notes.':'No saved notes yet.'));undo.hidden=!(deletedNotes.get(app.appid)?.length);}
  function select(id){const n=entries().find(n=>n.id===id);if(!n)return;current={...n};selectedNotes.set(app.appid,id);title.value=n.title;text.value=n.text;dates.textContent=n.created?`Created ${date(n.created)} · Edited ${date(n.updated)}`:'Original date unavailable (preserved from the previous version).';count.textContent=`${n.text.length.toLocaleString()} / 20,000 characters`;status.textContent=store.error||(gameDrafts.has(id)?'Unsaved draft. Choose Save note.':'Saved locally.');fill();}
  function fresh(){const now=Date.now(),n={id:'note-'+Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16)).join('-'),title:'',text:'',created:now,updated:now};gameDrafts.set(n.id,n);search.value='';select(n.id);title.focus();}
  const undo=button('Undo deletion',()=>{const stack=deletedNotes.get(app.appid)||[],n=stack.at(-1);if(!n)return;if(change(()=>store.saveNote(app.appid,n),status)){stack.pop();search.value='';select(n.id);status.textContent='Note restored.';fill();}});
  const save=button('Save note',()=>{if(!current)return;const n={...current,title:title.value.trim()||'Untitled note',text:text.value,updated:Math.max(Date.now(),current.updated)};if(change(()=>store.saveNote(app.appid,n),status)){gameDrafts.delete(n.id);select(n.id);status.textContent='Saved locally.';}});
  const remove=button('Delete note',()=>{if(!current)return;const n={...current,title:title.value,text:text.value};if(change(()=>store.deleteNote(app.appid,n.id),status)){const stack=deletedNotes.get(app.appid)||[];stack.push(n);deletedNotes.set(app.appid,stack);gameDrafts.delete(n.id);const next=entries()[0];if(next)select(next.id);else fresh();status.textContent='Note deleted. Undo is available until Steam closes.';fill();}});
  const edit=()=>{if(!current)return;current={...current,title:title.value,text:text.value};gameDrafts.set(current.id,{...current});count.textContent=`${text.value.length.toLocaleString()} / 20,000 characters`;status.textContent='Unsaved changes. Choose Save note.';fill();};title.oninput=edit;text.oninput=edit;search.oninput=fill;
  toolbar.append(search,button('New note',fresh),undo);actions.append(save,remove);editor.append(title,dates,text,count,actions);layout.append(list,editor);d.append(toolbar,layout,node('p','oled-tools-hint','Notes stay on this computer. Save drafts before exiting Steam. Queue & notes backup includes every saved note.'));
  d.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();save.click();}});
  const first=openID||selectedNotes.get(app.appid)||entries()[0]?.id;if(first&&entries().some(n=>n.id===first))select(first);else fresh();
 }
 function backup(){
  const d=modal('Queue & notes backup','backup'),area=node('textarea','oled-tools-notes');area.setAttribute('aria-label','Library backup JSON');area.spellcheck=false;let reviewed=null;
   const status=message(d),replace=button('Replace saved queue & notes',()=>{try{if(!reviewed||reviewed!==area.value)throw Error('Review this backup first.');store.importText(area.value);drafts.clear();deletedNotes.clear();selectedNotes.clear();signature='';render();status.textContent='Queue and notes imported.';replace.disabled=true;reviewed=null;}catch(e){status.textContent=e.message;}});replace.disabled=true;
  area.oninput=()=>{reviewed=null;replace.disabled=true;};
  d.append(node('p',null,'Backups contain your game IDs and note text. Keep a copy somewhere safe. Import replaces the saved queue and notes; it does not change feature switches.'),area,
   button('Export to text',()=>{try{area.value=store.exportText();reviewed=null;replace.disabled=true;area.focus();area.select();status.textContent=store.error||'Copy this text to a file to keep a backup.';}catch(e){status.textContent=e.message;}}),
   button('Review import',()=>{try{const data=core.parseImport(area.value);reviewed=area.value;replace.disabled=false;status.textContent=`Replace current data with ${data.queue.length} queued games and ${Object.values(data.notes).reduce((sum,n)=>sum+n.length,0)} notes? Export first if you want to keep it.`;}catch(e){status.textContent=e.message;replace.disabled=true;}}),replace);
 }
 function render(){
  if(stopped||document.hidden||!enabled())return;
  refreshAction?.();if(prefs().pickerEnabled)window.__oledHomeBanner?.rememberAction?.();
  const cssPresent=getComputedStyle(document.documentElement).getPropertyValue('--oled-tools-enabled').trim()==='1';
  if(seenCss&&!cssPresent){stop();return;}if(cssPresent)seenCss=true;
  const p=prefs(),home=document.querySelector('.LibraryHome,.-Jz-lDb1AVM-'),game=selected(),all=apps(),map=new Map(all.map(a=>[a.appid,a]));
  const sig=JSON.stringify([!!home,game?.app.appid,p.queueEnabled,p.pickerEnabled,p.notesEnabled,p.notesPreview,store.data.queue,store.error,store.data.queue.map(id=>map.get(id)?.display_name),all.length]);
  if(sig===signature&&(!home||!(p.queueEnabled||p.pickerEnabled)||document.getElementById('oled-library-tools'))&&(!game||!(p.queueEnabled||p.notesEnabled)||document.getElementById('oled-game-tools')))return;
  signature=sig;closeMenu();document.getElementById('oled-library-tools')?.remove();document.getElementById('oled-game-tools')?.remove();document.getElementById('oled-picker-action')?.remove();
  if(home&&(p.queueEnabled||p.pickerEnabled)){
   const box=node('section','oled-library-tools');box.id='oled-library-tools';box.setAttribute('aria-label','Library tools');const head=node('div','oled-tools-heading');if(p.queueEnabled)head.append(node('h2',null,'Play Next'));
   if(p.queueEnabled)head.append(button('Add game',addDialog));if(p.pickerEnabled){const pick=button('Help me choose',picker);pick.id='oled-picker-action';head.append(pick);}box.append(head);const status=message(box);
   if(store.error)status.textContent=store.error;
   if(p.queueEnabled){const list=node('ol','oled-tools-queue');for(const [index,id] of store.data.queue.entries()){
    const app=map.get(id),row=node('li','oled-tools-queue-item');row.dataset.oledGame=id;row.draggable=true;
    const cover=button('',()=>{if(app)navigate(id);});cover.className='oled-tools-cover';cover.setAttribute('aria-label',app?'View '+app.display_name:'Unavailable or hidden game');if(app)cover.append(artwork(app,'oled-tools-cover-art'));cover.append(node('span','oled-tools-game-name',app?.display_name||'Unavailable or hidden game'));
    const more=button('•••',e=>queueMenu(e,id,index,status,more));more.className='oled-tools-more';more.setAttribute('aria-label','Actions for '+(app?.display_name||'unavailable game'));more.setAttribute('aria-haspopup','menu');row.append(cover,more);
    row.oncontextmenu=e=>queueMenu(e,id,index,status,cover);cover.onkeydown=e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))queueMenu(e,id,index,status,cover);else if(e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(()=>store.move(id,e.key==='ArrowLeft'?-1:1),status);document.querySelector(`[data-oled-game="${id}"] .oled-tools-cover`)?.focus();}else if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();(e.key==='ArrowLeft'?row.previousElementSibling:row.nextElementSibling)?.querySelector('.oled-tools-cover')?.focus();}};
    row.ondragstart=e=>{dragged=id;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(id));row.classList.add('is-dragging');};row.ondragend=()=>{dragged=null;row.classList.remove('is-dragging');document.querySelectorAll('.oled-drop-target').forEach(e=>e.classList.remove('oled-drop-target'));};row.ondragover=e=>{if(dragged!==null){e.preventDefault();e.dataTransfer.dropEffect='move';row.classList.add('oled-drop-target');}};row.ondragleave=()=>row.classList.remove('oled-drop-target');row.ondrop=e=>{e.preventDefault();if(dragged!==null)change(()=>store.moveTo(dragged,index),status);dragged=null;};list.append(row);
   }box.append(list);if(!store.data.queue.length)box.append(node('p','oled-tools-hint','Your next adventure starts here. Add a few games you want to play.'));}
   const anchor=home.closest('.Body.InnerContainer')||home.parentElement,hero=anchor.querySelector('#oled-continue');if(hero)hero.after(box);else anchor.prepend(box);
  }
  if(game&&(p.queueEnabled||p.notesEnabled)&&map.has(game.app.appid)){
   const box=node('div','oled-game-tools');box.id='oled-game-tools';box.setAttribute('aria-label','Game tools');const status=message(box);
   if(p.queueEnabled){const queued=store.data.queue.includes(game.app.appid);box.append(button(queued?'Remove from Play Next':'Add to Play Next',()=>change(()=>queued?store.remove(game.app.appid):store.add(game.app.appid),status)));}
   if(p.notesEnabled){const saved=store.data.notes[game.app.appid]||[];box.append(button('Personal notes',()=>notes(game.app)));if(p.notesPreview&&saved.length){const latest=[...saved].sort((a,b)=>b.updated-a.updated)[0],preview=button('',()=>notes(game.app,latest.id));preview.className='oled-note-preview';preview.append(node('span','oled-tools-hint','Where I left off'),node('strong',null,latest.title),node('span',null,latest.text.slice(0,180)+(latest.text.length>180?'…':'')));box.append(preview);}}game.bar.after(box);
  }
 }
 const safeRender=()=>{try{render();}catch(e){console.warn('[STEAM OLED] Library tools unavailable',e);}};
 const pause=()=>{clearInterval(timer);timer=null;clearTimeout(scheduled);scheduled=null;observer?.disconnect();observer=null;};
 function sync(){
  pause();signature='';const p=prefs();if(dialogFeature&&dialogFeature!=='backup'&&!p[dialogFeature])clearDialog();
  if(!enabled()){closeMenu();document.getElementById('oled-library-tools')?.remove();document.getElementById('oled-game-tools')?.remove();return;}
  if(document.hidden||stopped)return;
  safeRender();timer=setInterval(safeRender,5000);
  observer=new MutationObserver(records=>{if(records.every(r=>r.target.closest?.('.oled-library-tools,.oled-game-tools,.oled-tools-dialog')))return;if(!scheduled)scheduled=setTimeout(()=>{scheduled=null;safeRender();},150);});
  observer.observe(document.body,{childList:true,subtree:true});
 }
 const storageChanged=e=>{if(e.key!==core.KEY&&e.key!==null)return;store.reload();signature='';safeRender();};
 const stop=()=>{stopped=true;pause();clearDialog();closeMenu();document.removeEventListener('pointerdown',dismissMenu,true);document.getElementById('oled-library-tools')?.remove();document.getElementById('oled-game-tools')?.remove();window.removeEventListener('oled-preferences-changed',sync);window.removeEventListener('storage',storageChanged);document.removeEventListener('visibilitychange',sync);window.removeEventListener('pagehide',stop);};
 window.__oledLibraryTools={stop,backup,get status(){return {active:enabled(),polling:timer!==null,error:store.error};}};
 window.addEventListener('oled-preferences-changed',sync);window.addEventListener('storage',storageChanged);document.addEventListener('visibilitychange',sync);window.addEventListener('pagehide',stop,{once:true});sync();
})();


