(() => {
 'use strict';
 const defaults={accentMode:'artwork',color:'#58a6ed',banner:true,details:true,corners:true,radius:10,selection:true,motion:true,countdown:true,playCard:true,density:'native',focus:false,hideNews:true,hideActivity:true,bannerSource:'recent',pinnedApp:0,bannerHeight:370,surface:'black',border:24,contrast:false,countdownColor:'#71cbf8',countdownSize:'full',queueEnabled:false,pickerEnabled:false,notesEnabled:false,notesPreview:false,friendsOLED:true,settingsOLED:true};
 const enums={accentMode:['artwork','custom','steam'],density:['native','compact','comfortable'],bannerSource:['recent','pinned'],surface:['black','raised'],countdownSize:['full','compact']};
 const ranges={radius:[0,18],pinnedApp:[0,4294967295],bannerHeight:[260,520],border:[0,70]};
 function validate(input,strict=false){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Settings must be a JSON object.');
  const result={...defaults};
  for(const k of Object.keys(defaults)){
   if(!Object.hasOwn(input,k))continue;
   const v=input[k];let valid=typeof v===typeof defaults[k];
   if(typeof v==='number')valid=valid&&Number.isFinite(v)&&Number.isInteger(v);
   if(enums[k])valid=valid&&enums[k].includes(v);
   if(k==='color'||k==='countdownColor')valid=valid&&/^#[0-9a-f]{6}$/i.test(v);
   if(!valid){if(strict)throw Error('Invalid setting: '+k);continue;}
   result[k]=ranges[k]?Math.min(ranges[k][1],Math.max(ranges[k][0],v)):v;
  }
  return result;
 }
 const presets={enhanced:{...defaults},classic:{...defaults,accentMode:'steam',banner:false,details:false,corners:false,selection:false,motion:false,countdown:false,playCard:false}};
 function importText(text){
  if(typeof text!=='string'||text.length>32768)throw Error('Settings file is too large (maximum 32 KB).');
  const data=JSON.parse(text);
  if(data?.format!=='steam-oled-settings'||data.version!==1)throw Error('This is not a supported STEAM OLED settings file.');
  return validate(data.preferences,true);
 }
 const api={defaults,presets,validate,importText,exportText:p=>JSON.stringify({format:'steam-oled-settings',version:1,preferences:validate(p)},null,2)};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else window.__oledPrefsSchema=api;
})();



(() => {
 'use strict';
 if(location.hostname!=='steamloopback.host')return;
 window.__oledRefinements?.stop();
 const schema=window.__oledPrefsSchema;if(!schema)return;
 const root=document.documentElement,key='steam-oled-preferences-v1';
 let prefs={...schema.defaults},timer,lastArt='',cachedColor='#58a6ed',returnFocus=null,seenCss=false,stopped=false;
 try{prefs=schema.validate(JSON.parse(localStorage.getItem(key)||'{}'));}catch{}
 const flags=['banner','corners','selection','motion','playCard','focus','hideNews','hideActivity','contrast'];
 const properties=['--oled-accent','--oled-accent-rgb','--oled-radius','--oled-small-radius','--oled-banner-height','--oled-panel','--oled-border','--oled-countdown-color'];
 const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
 const color=c=>{root.style.setProperty('--oled-accent',c);root.style.setProperty('--oled-accent-rgb',[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)).join(','));};
 const apply=()=>{
  for(const k of flags)root.dataset['oled'+k[0].toUpperCase()+k.slice(1)]=String(prefs[k]);
  root.dataset.oledAccent=prefs.accentMode;root.dataset.oledDensity=prefs.density;root.dataset.oledSurface=prefs.surface;root.dataset.oledCountdownSize=prefs.countdownSize;
  root.style.setProperty('--oled-radius',(prefs.corners?prefs.radius:0)+'px');root.style.setProperty('--oled-small-radius',(prefs.corners?Math.min(6,prefs.radius):0)+'px');
  root.style.setProperty('--oled-banner-height',prefs.bannerHeight+'px');root.style.setProperty('--oled-panel',prefs.surface==='raised'?'#101418':'#000');
  root.style.setProperty('--oled-border',`rgba(170,190,210,${prefs.border/100})`);root.style.setProperty('--oled-countdown-color',prefs.countdownColor);
  color(prefs.accentMode==='custom'?prefs.color:prefs.accentMode==='steam'?'#58a6ed':cachedColor);window.dispatchEvent(new Event('oled-preferences-changed'));
 };
 const update=patch=>{
  const next=schema.validate({...prefs,...patch});
  try{localStorage.setItem(key,JSON.stringify(next));}catch{
   const dialog=document.getElementById('oled-settings-dialog');
   if(dialog){let error=dialog.querySelector('#oled-settings-save-error');if(!error){error=el('p','oled-settings-note');error.id='oled-settings-save-error';error.setAttribute('role','alert');dialog.prepend(error);}error.textContent='Settings could not be saved. Your previous settings are still active. Export them and try again.';
    for(const input of dialog.querySelectorAll('[name]')){const v=prefs[input.name];if(input.type==='checkbox')input.checked=v;else input.value=String(v);if(input.type==='range'){const out=input.parentElement.querySelector('output');if(out)out.textContent=String(v);}}
   }return false;
  }
  prefs=next;document.getElementById('oled-settings-save-error')?.remove();apply();return true;
 };
 const close=()=>{document.getElementById('oled-settings-dialog')?.remove();if(returnFocus?.isConnected)returnFocus.focus();};
 const compatibility=()=>{const o=window.opener;return {libraryData:!!o?.appStore?.allApps,artwork:typeof o?.appDetailsStore?.GetHeroImage==='function'||typeof o?.appDetailsStore?.GetHeroImages==='function',releaseData:typeof o?.StoreItemCache?.QueueAppRequest==='function',nativeButton:window.__oledHomeBanner?.status||'Not checked — open Library Home'};};
 const open=()=>{
  if(document.getElementById('oled-settings-dialog'))return;returnFocus=document.activeElement;
  const dialog=el('dialog','oled-settings');dialog.id='oled-settings-dialog';dialog.setAttribute('aria-labelledby','oled-settings-title');
  const header=el('div','oled-settings-header'),title=el('h2',null,'STEAM OLED');title.id='oled-settings-title';
  const done=el('button',null,'Done');done.type='button';done.onclick=close;header.append(title,done);dialog.append(header,el('p','oled-settings-intro','0.9.5 Beta · Your changes apply immediately.'));
  const status=el('p','oled-settings-note');status.setAttribute('role','status');
  const searchWrap=el('div','oled-settings-search'),search=el('input'),clear=el('button',null,'Clear');
  search.type='search';search.placeholder='Search OLED settings';search.setAttribute('aria-label','Search OLED settings');clear.type='button';clear.onclick=()=>{search.value='';filterSettings();search.focus();};searchWrap.append(search,clear);dialog.append(searchWrap);
  const searchStatus=el('p','oled-settings-note');searchStatus.setAttribute('role','status');searchStatus.setAttribute('aria-live','polite');searchWrap.after(searchStatus);
  let savedOpen=null;
  function filterSettings(){
   const words=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean),groups=[...dialog.querySelectorAll('.oled-settings-group')];
   if(words.length&&!savedOpen)savedOpen=new Map(groups.map(g=>[g,g.open]));
   let count=0;
   for(const g of groups){const heading=g.querySelector('summary').textContent.toLowerCase(),whole=words.every(w=>heading.includes(w));let matches=0;
    for(const child of [...g.children].filter(c=>c.tagName!=='SUMMARY')){const text=(heading+' '+child.textContent+' '+[...child.querySelectorAll('[name]')].map(n=>n.name).join(' ')).toLowerCase();child.hidden=words.length>0&&!whole&&!words.every(w=>text.includes(w));if(!child.hidden)matches++;}
    g.hidden=words.length>0&&matches===0;if(!g.hidden){count++;if(words.length)g.open=true;}if(!words.length&&savedOpen)g.open=savedOpen.get(g);
   }
   if(!words.length)savedOpen=null;
   preview.hidden=!!words.length;presetRow.hidden=!!words.length;
   searchStatus.textContent=words.length?(count?`${count} matching section${count===1?'':'s'}`:'No matching settings. Try “banner”, “notes”, or “corners”.'):'';
   clear.hidden=!words.length;
  }
  search.oninput=filterSettings;clear.hidden=true;
  search.onkeydown=e=>{if(e.key==='Escape'&&search.value){e.preventDefault();e.stopPropagation();search.value='';filterSettings();}};
  const preview=el('div','oled-preview');preview.setAttribute('role','img');preview.setAttribute('aria-label','Live schematic preview of your banner, card surface, corners and accent');
  preview.append(el('div','oled-preview-hero','Library artwork'),el('div','oled-preview-card','Play & game statistics'),el('div','oled-preview-news','News & activity'));dialog.append(preview);
  const presetRow=el('div','oled-preset-row');for(const [name,label] of [['classic','Classic OLED'],['enhanced','Enhanced OLED']]){const b=el('button',null,label);b.type='button';b.onclick=()=>{if(update(schema.presets[name])){close();open();}};presetRow.append(b);}dialog.append(presetRow,el('p','oled-settings-note','Presets reset the controls below. Export first to keep your setup.'));
  let section=dialog;
  const group=(title,description)=>{const box=el('details','oled-settings-group');box.open=true;box.append(el('summary',null,title),el('p','oled-settings-note',description));dialog.append(box);section=box;};
  const row=label=>{const n=el('label','oled-setting-row');n.append(el('span',null,label));section.append(n);return n;};
  const toggle=(k,label)=>{const n=row(label),input=el('input');input.type='checkbox';input.checked=prefs[k];input.name=k;input.onchange=()=>update({[k]:input.checked});n.append(input);};
  const select=(k,label,options)=>{const n=row(label),input=el('select');input.name=k;for(const [v,t] of options){const option=el('option',null,t);option.value=v;input.append(option);}input.value=String(prefs[k]);input.onchange=()=>update({[k]:typeof schema.defaults[k]==='number'?Number(input.value):input.value});n.append(input);};
  const range=(k,label,min,max,suffix)=>{const n=row(label),input=el('input'),out=el('output',null,prefs[k]+suffix);input.type='range';input.min=min;input.max=max;input.value=prefs[k];input.name=k;input.oninput=()=>{out.textContent=input.value+suffix;update({[k]:Number(input.value)});};n.append(input,out);};
  const picker=(k,label)=>{const n=row(label),input=el('input');input.type='color';input.value=prefs[k];input.name=k;input.oninput=()=>update({[k]:input.value});n.append(input);};
  group('Appearance','Adjust surfaces, spacing and outlines. Steam controls its action-button colors.');
  toggle('friendsOLED','OLED Friends window');
  toggle('settingsOLED','OLED Steam Settings');
  select('surface','Card surfaces',[['black','Pure OLED black'],['raised','Raised dark cards']]);range('border','Border visibility',0,70,'%');
  select('density','Spacing',[['native','Steam default'],['compact','Compact'],['comfortable','Comfortable']]);toggle('corners','Rounded corners');range('radius','Corner radius',0,18,' px');toggle('playCard','Separate Play / statistics card');
  select('accentMode','Accent source',[['artwork','Game artwork'],['steam','Steam blue'],['custom','Custom color']]);picker('color','Custom accent');toggle('selection','Accent selection highlights');toggle('contrast','Brighter secondary text');toggle('motion','Gentle motion');
  group('Library banner','Display the last-played game or a pinned favorite. Missing artwork falls back to the title.');
  toggle('banner','Show banner');toggle('details','Shortcut & achievement progress');select('bannerSource','Banner game',[['recent','Last played'],['pinned','Pinned favorite']]);
  const apps=Array.from(window.opener?.appStore?.allApps||[]).filter(a=>a.app_type===1&&a.visible_in_game_list!==false&&!window.opener?.collectionStore?.BIsHidden?.(a.appid)).sort((a,b)=>a.display_name.localeCompare(b.display_name));
  const options=[['0','Choose a game…'],...apps.map(a=>[String(a.appid),a.display_name])];if(prefs.pinnedApp&&!apps.some(a=>a.appid===prefs.pinnedApp))options.push([String(prefs.pinnedApp),'Pinned game unavailable on this account']);
  select('pinnedApp','Pinned game',options);range('bannerHeight','Banner height',260,520,' px');
  group('Focus mode','Choose what disappears when Focus mode is enabled. Games and shelves remain available.');toggle('focus','Enable Focus mode');toggle('hideNews','Hide What’s New');toggle('hideActivity','Hide game activity feed');
  group('Release countdown','Uses Steam’s standard scheduled release. Edition-specific early access may differ. Unknown dates keep Steam’s label.');toggle('countdown','Show release countdown');select('countdownSize','Countdown layout',[['full','Full width'],['compact','Compact']]);picker('countdownColor','Countdown heading color');
  group('Library tools','Optional additions, off by default. Turning them off keeps your saved queue and notes.');
  toggle('queueEnabled','Play Next queue');toggle('pickerEnabled','Game picker');toggle('notesEnabled','Personal game notes');toggle('notesPreview','Where I left off preview');
  const libraryBackup=el('button',null,'Queue & notes backup');libraryBackup.type='button';libraryBackup.onclick=()=>{if(window.__oledLibraryTools)window.__oledLibraryTools.backup();else status.textContent='Library tools are unavailable. Restart Steam after updating the theme.';};section.append(libraryBackup);
  group('Backup & compatibility','Export contains preferences and an optional pinned game ID. Queue and notes use their separate backup above.');
  const area=el('textarea','oled-settings-json');area.setAttribute('aria-label','Settings JSON to export or import');area.placeholder='Export here, or paste settings to import.';area.spellcheck=false;section.append(area);
  const buttons=el('div','oled-preset-row');
  const exportButton=el('button',null,'Export settings');exportButton.onclick=()=>{area.value=schema.exportText(prefs);area.focus();area.select();status.textContent='Settings exported. Copy the text or save the JSON file.';};
  const download=el('button',null,'Save JSON');download.onclick=()=>{const url=URL.createObjectURL(new Blob([schema.exportText(prefs)],{type:'application/json'}));const a=el('a');a.href=url;a.download='steam-oled-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Download requested. If Steam blocks it, use Export settings and copy the text.';};
  const importButton=el('button',null,'Import settings');importButton.onclick=()=>{try{if(update(schema.importText(area.value))){close();open();document.querySelector('#oled-settings-dialog [role=status]').textContent='Settings imported successfully.';}}catch(e){status.textContent=e.message;}};
  buttons.append(exportButton,download,importButton);section.append(buttons);
  const file=el('input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Load a settings JSON file');file.onchange=async()=>{const f=file.files[0];if(!f)return;if(f.size>32768){status.textContent='File is too large (maximum 32 KB).';return;}area.value=await f.text();status.textContent='File loaded. Choose Import settings to apply it.';};section.append(file);
  const check=el('button','oled-reset','Check compatibility');check.onclick=()=>{const c=compatibility();status.textContent=`Library: ${c.libraryData?'available':'unavailable'} · Artwork: ${c.artwork?'available':'unavailable'} · Release dates: ${c.releaseData?'available':'unavailable'} · Banner button: ${c.nativeButton}.`;};section.append(check);
  const reset=el('button','oled-reset','Reset to Enhanced');reset.onclick=()=>{if(update(schema.defaults)){close();open();}};section.append(reset);
  dialog.append(status,el('p','oled-settings-note','Reduced motion is respected. Store and Community pages are untouched.'));
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});document.body.append(dialog);dialog.showModal();search.focus();
 };
 const sample=img=>{
  try{
   const canvas=document.createElement('canvas');canvas.width=48;canvas.height=24;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,48,24);const data=ctx.getImageData(0,0,48,24).data,bins=new Map();
   for(let i=0;i<data.length;i+=4){const [r,g,b]=data.slice(i,i+3),max=Math.max(r,g,b),min=Math.min(r,g,b),sat=max-min;if(data[i+3]<128||max<65||min>205||sat<30)continue;const k=[r,g,b].map(v=>Math.floor(v/32)).join(',');const bin=bins.get(k)||{score:0,sum:[0,0,0],n:0};bin.score+=sat;bin.n++;[r,g,b].forEach((v,j)=>bin.sum[j]+=v);bins.set(k,bin);}
   const winner=[...bins.values()].sort((a,b)=>b.score-a.score)[0];if(!winner)return '#58a6ed';let rgb=winner.sum.map(v=>v/winner.n);const max=Math.max(...rgb);rgb=rgb.map(v=>Math.round(Math.min(255,v*(210/max)*.8+45)));return '#'+rgb.map(v=>v.toString(16).padStart(2,'0')).join('');
  }catch{return '#58a6ed';}
 };

 const tick=()=>{
  if(stopped||document.hidden)return;
  if(getComputedStyle(root).getPropertyValue('--oled-refinements-enabled').trim()!=='1'){if(seenCss)stop();return;}seenCss=true;
  const footer=document.querySelector('.BottomBar');if(footer&&!document.getElementById('oled-settings-button')){const b=el('button',null,'OLED');b.id='oled-settings-button';b.title='STEAM OLED settings';b.setAttribute('aria-label','STEAM OLED settings');b.onclick=open;footer.append(b);}
  if(prefs.accentMode!=='artwork')return;
  const img=[...document.querySelectorAll('.HeaderBackgroundImage img,.oled-continue-art')].find(i=>i.complete&&i.naturalWidth>0&&!/blur/i.test(i.src));
  const src=img?.currentSrc||'';if(src!==lastArt){lastArt=src;cachedColor=img?sample(img):'#58a6ed';color(cachedColor);}
 };
 const storage=e=>{if(e.key!==key)return;try{prefs=schema.validate(JSON.parse(e.newValue)||{});apply();}catch{}};
 const visibility=()=>{clearInterval(timer);if(!document.hidden&&!stopped){tick();timer=setInterval(tick,3000);}};
 const stop=()=>{stopped=true;clearInterval(timer);window.removeEventListener('storage',storage);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',stop);close();document.getElementById('oled-settings-button')?.remove();for(const k of [...flags,'accent','density','surface','countdownSize'])delete root.dataset['oled'+k[0].toUpperCase()+k.slice(1)];for(const k of properties)root.style.removeProperty(k);};
 window.__oledRefinements={get preferences(){return {...prefs};},update,open,stop,compatibility};
 window.addEventListener('storage',storage);document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',stop,{once:true});apply();visibility();
})();



