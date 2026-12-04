(() => {
 'use strict';
 const KEY='steam-oled-library-tools-v1',MAX_QUEUE=100,MAX_NOTE=20000;
 const validID=id=>Number.isSafeInteger(id)&&id>0&&id<=4294967295;
 const empty=()=>({version:1,queue:[],notes:{}});
 function validate(value){
  if(!value||value.version!==1||!Array.isArray(value.queue)||!value.notes||typeof value.notes!=='object'||Array.isArray(value.notes))throw Error('Unsupported library data.');
  if(value.queue.length>MAX_QUEUE||value.queue.some(id=>!validID(id))||new Set(value.queue).size!==value.queue.length)throw Error('Queue must contain up to 100 unique game IDs.');
  const notes={};
  if(Object.keys(value.notes).length>1000)throw Error('Maximum 1,000 game notes.');
  for(const [id,text] of Object.entries(value.notes)){
   if(!validID(Number(id))||String(Number(id))!==id||typeof text!=='string'||text.length>MAX_NOTE)throw Error('Invalid game note (maximum 20,000 characters).');
   if(text)notes[id]=text;
  }
  return {version:1,queue:[...value.queue],notes};
 }
 function createStore(storage){
  let data=empty(),error='';
  try{const raw=storage.getItem(KEY);if(raw)data=validate(JSON.parse(raw));}catch{error='Saved library data could not be read. Export the raw backup before replacing it.';}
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
   note(id,text){if(!validID(id))throw Error('Invalid game.');write({...data,notes:{...data.notes,[id]:text}});},
   reload(){try{const raw=storage.getItem(KEY);data=raw?validate(JSON.parse(raw)):empty();error='';}catch{error='Saved library data could not be read. Export the raw backup before replacing it.';}},
   exportText(){if(error)return storage.getItem(KEY)||'';return JSON.stringify({format:'steam-oled-library',...data},null,2);},
   importText(text){const next=parseImport(text);write(next,true);},
  };
 }
 function parseImport(text){
  if(typeof text!=='string'||text.length>2000000)throw Error('Backup is too large (maximum 2 million characters).');
  const value=JSON.parse(text);if(value?.format!=='steam-oled-library')throw Error('Choose a STEAM OLED library backup, not a settings backup.');return validate(value);
 }
 function candidates(apps,filters,queue){return apps.filter(app=>(!filters.installed||Array.from(app.per_client_data||[]).some(c=>c.installed))&&(!filters.unplayed||(!app.rt_last_time_played&&!(app.minutes_playtime_forever>0)))&&(!filters.queued||queue.includes(app.appid)));}
 function pick(apps,lastID,random=Math.random){if(!apps.length)return null;const pool=apps.length>1?apps.filter(a=>a.appid!==lastID):apps;return pool[Math.min(pool.length-1,Math.floor(random()*pool.length))];}
 const api={KEY,MAX_NOTE,validate,createStore,parseImport,candidates,pick};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else window.__oledLibraryCore=api;
})();

(() => {
 'use strict';
 if(location.hostname!=='steamloopback.host')return;
 window.__oledLibraryTools?.stop();
 const core=window.__oledLibraryCore;if(!core)return;
 let storage;try{storage=localStorage;}catch{storage={getItem(){throw Error('Unavailable');},setItem(){throw Error('Unavailable');}};}
 const store=core.createStore(storage),drafts=new Map();
 let timer=null,observer=null,scheduled=null,stopped=false,signature='',dialog=null,dialogFeature='',returnFocus=null,seenCss=false;
 const prefs=()=>window.__oledRefinements?.preferences||{};
 const enabled=()=>{const p=prefs();return !!(p.queueEnabled||p.pickerEnabled||p.notesEnabled);};
 const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
 const button=(text,action)=>{const b=node('button',null,text);b.type='button';b.onclick=action;return b;};
 const apps=()=>Array.from(window.opener?.appStore?.allApps||[]).filter(a=>a.app_type===1&&a.visible_in_game_list!==false&&!window.opener?.collectionStore?.BIsHidden?.(a.appid));
 const navigate=id=>window.opener?.SteamClient?.URL?.ExecuteSteamURL('steam://nav/games/details/'+id);
 const selected=()=>{const bar=document.querySelector('.InPage');let fiber=bar?.[Object.keys(bar).find(k=>k.startsWith('__reactFiber$'))];for(;fiber;fiber=fiber.return){const app=fiber.memoizedProps?.overview;if(app?.appid)return {bar,app};}return null;};
 const clearDialog=()=>{dialog?.remove();dialog=null;dialogFeature='';if(returnFocus?.isConnected)returnFocus.focus();};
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
  const d=modal('What should I play?','pickerEnabled'),filters={installed:false,unplayed:false,queued:false},options=node('div','oled-tools-filters'),result=node('div','oled-tools-pick'),status=message(d);let last=null;
  for(const [key,label] of [['installed','Installed on a device'],['unplayed','Never played'],['queued','In Play Next']]){const l=node('label'),input=node('input');input.type='checkbox';input.onchange=()=>{filters[key]=input.checked;last=null;result.replaceChildren();status.textContent='Filters changed. Pick a game to continue.';};l.append(input,document.createTextNode(label));options.append(l);}
  const choose=()=>{const pool=core.candidates(apps(),filters,store.data.queue),app=core.pick(pool,last);result.replaceChildren();if(!app){status.textContent='No games match. Try turning off a filter.';return;}last=app.appid;status.textContent=`Chosen from ${pool.length} eligible game${pool.length===1?'':'s'}.`;
   result.append(node('h3',null,app.display_name),node('p',null,'Open the game page to use Steam’s Play, Install, or Stop controls.'),button('View in Library',()=>{clearDialog();navigate(app.appid);}));
   if(prefs().queueEnabled&&!store.data.queue.includes(app.appid)){const add=button('Add to Play Next',()=>{if(change(()=>store.add(app.appid),status)){add.disabled=true;add.textContent='Added';}});result.append(add);}
  };
  d.append(options,button('Pick a game',choose),result);choose();
 }
 function notes(app){
  if(!prefs().notesEnabled)return;
  const d=modal('Notes · '+app.display_name,'notesEnabled'),text=node('textarea','oled-tools-notes'),status=message(d);text.maxLength=core.MAX_NOTE;text.setAttribute('aria-label','Personal notes for '+app.display_name);text.placeholder='Where did you leave off?';
  text.value=drafts.has(app.appid)?drafts.get(app.appid):(store.data.notes[app.appid]||'');
  const count=node('p','oled-tools-hint'),refresh=()=>{count.textContent=`${text.value.length.toLocaleString()} / 20,000 characters`;};
  text.oninput=()=>{drafts.set(app.appid,text.value);status.textContent='Unsaved changes. Choose Save note.';refresh();};
  const save=button('Save note',()=>{if(change(()=>store.note(app.appid,text.value),status))drafts.delete(app.appid);});
  status.textContent=store.error||(drafts.has(app.appid)?'Unsaved draft restored.':'Stored locally in this Steam browser profile. Not synced to Steam Cloud.');
  d.append(text,count,save,node('p','oled-tools-hint','Closing keeps an unsaved draft until Steam closes. Save before exiting Steam.'));refresh();text.focus();
 }
 function backup(){
  const d=modal('Queue & notes backup','backup'),area=node('textarea','oled-tools-notes');area.setAttribute('aria-label','Library backup JSON');area.spellcheck=false;let reviewed=null;
  const status=message(d),replace=button('Replace saved queue & notes',()=>{try{if(!reviewed||reviewed!==area.value)throw Error('Review this backup first.');store.importText(area.value);drafts.clear();signature='';render();status.textContent='Queue and notes imported.';replace.disabled=true;reviewed=null;}catch(e){status.textContent=e.message;}});replace.disabled=true;
  area.oninput=()=>{reviewed=null;replace.disabled=true;};
  d.append(node('p',null,'Backups contain your game IDs and note text. Keep a copy somewhere safe. Import replaces the saved queue and notes; it does not change feature switches.'),area,
   button('Export to text',()=>{try{area.value=store.exportText();reviewed=null;replace.disabled=true;area.focus();area.select();status.textContent=store.error||'Copy this text to a file to keep a backup.';}catch(e){status.textContent=e.message;}}),
   button('Review import',()=>{try{const data=core.parseImport(area.value);reviewed=area.value;replace.disabled=false;status.textContent=`Replace current data with ${data.queue.length} queued games and ${Object.keys(data.notes).length} notes? Export first if you want to keep it.`;}catch(e){status.textContent=e.message;replace.disabled=true;}}),replace);
 }
 function render(){
  if(stopped||document.hidden||!enabled())return;
  const cssPresent=getComputedStyle(document.documentElement).getPropertyValue('--oled-tools-enabled').trim()==='1';
  if(seenCss&&!cssPresent){stop();return;}if(cssPresent)seenCss=true;
  const p=prefs(),home=document.querySelector('.LibraryHome'),game=selected(),all=apps(),map=new Map(all.map(a=>[a.appid,a]));
  const sig=JSON.stringify([!!home,game?.app.appid,p.queueEnabled,p.pickerEnabled,p.notesEnabled,store.data.queue,store.error,store.data.queue.map(id=>map.get(id)?.display_name),all.length]);
  if(sig===signature&&(!home||!(p.queueEnabled||p.pickerEnabled)||document.getElementById('oled-library-tools'))&&(!game||!(p.queueEnabled||p.notesEnabled)||document.getElementById('oled-game-tools')))return;
  signature=sig;document.getElementById('oled-library-tools')?.remove();document.getElementById('oled-game-tools')?.remove();
  if(home&&(p.queueEnabled||p.pickerEnabled)){
   const box=node('section','oled-library-tools');box.id='oled-library-tools';box.setAttribute('aria-label','Library tools');const head=node('div','oled-tools-heading');head.append(node('h2',null,p.queueEnabled?'Play Next':'Game picker'));
   if(p.queueEnabled)head.append(button('Add game',addDialog));if(p.pickerEnabled)head.append(button('Pick something to play',picker));box.append(head);const status=message(box);
   if(store.error)status.textContent=store.error;
   if(p.queueEnabled){const list=node('ol','oled-tools-queue');for(const [index,id] of store.data.queue.entries()){
    const app=map.get(id),row=node('li','oled-tools-queue-item');row.append(node('span','oled-tools-game-name',app?.display_name||'Unavailable or hidden game'));
    if(app)row.append(button('View game',()=>navigate(id)));
    const up=button('↑',()=>change(()=>store.move(id,-1),status)),down=button('↓',()=>change(()=>store.move(id,1),status));up.disabled=index===0;down.disabled=index===store.data.queue.length-1;up.setAttribute('aria-label','Move game up');down.setAttribute('aria-label','Move game down');row.append(up,down,button('Remove',()=>change(()=>store.remove(id),status)));list.append(row);
   }box.append(list);if(!store.data.queue.length)box.append(node('p','oled-tools-hint','Your next adventure starts here. Add a few games you want to play.'));}
   const anchor=home.closest('.Body.InnerContainer')||home.parentElement,hero=anchor.querySelector('#oled-continue');if(hero)hero.after(box);else anchor.prepend(box);
  }
  if(game&&(p.queueEnabled||p.notesEnabled)&&map.has(game.app.appid)){
   const box=node('div','oled-game-tools');box.id='oled-game-tools';box.setAttribute('aria-label','Game tools');const status=message(box);
   if(p.queueEnabled){const queued=store.data.queue.includes(game.app.appid);box.append(button(queued?'Remove from Play Next':'Add to Play Next',()=>change(()=>queued?store.remove(game.app.appid):store.add(game.app.appid),status)));}
   if(p.notesEnabled)box.append(button('Personal notes',()=>notes(game.app)));game.bar.after(box);
  }
 }
 const safeRender=()=>{try{render();}catch(e){console.warn('[STEAM OLED] Library tools unavailable',e);}};
 const pause=()=>{clearInterval(timer);timer=null;clearTimeout(scheduled);scheduled=null;observer?.disconnect();observer=null;};
 function sync(){
  pause();signature='';const p=prefs();if(dialogFeature&&dialogFeature!=='backup'&&!p[dialogFeature])clearDialog();
  if(!enabled()){document.getElementById('oled-library-tools')?.remove();document.getElementById('oled-game-tools')?.remove();return;}
  if(document.hidden||stopped)return;
  safeRender();timer=setInterval(safeRender,5000);
  observer=new MutationObserver(records=>{if(records.every(r=>r.target.closest?.('.oled-library-tools,.oled-game-tools,.oled-tools-dialog')))return;if(!scheduled)scheduled=setTimeout(()=>{scheduled=null;safeRender();},150);});
  observer.observe(document.body,{childList:true,subtree:true});
 }
 const storageChanged=e=>{if(e.key!==core.KEY&&e.key!==null)return;store.reload();signature='';safeRender();};
 const stop=()=>{stopped=true;pause();clearDialog();document.getElementById('oled-library-tools')?.remove();document.getElementById('oled-game-tools')?.remove();window.removeEventListener('oled-preferences-changed',sync);window.removeEventListener('storage',storageChanged);document.removeEventListener('visibilitychange',sync);window.removeEventListener('pagehide',stop);};
 window.__oledLibraryTools={stop,backup,get status(){return {active:enabled(),polling:timer!==null,error:store.error};}};
 window.addEventListener('oled-preferences-changed',sync);window.addEventListener('storage',storageChanged);document.addEventListener('visibilitychange',sync);window.addEventListener('pagehide',stop,{once:true});sync();
})();

