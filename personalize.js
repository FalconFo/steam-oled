(() => {
 'use strict';
 const defaults={accentMode:'artwork',color:'#58a6ed',banner:true,details:true,corners:true,radius:10,selection:true,motion:true,countdown:true,playCard:true,density:'native',focus:false,hideNews:true,hideActivity:true,bannerSource:'recent',pinnedApp:0,bannerHeight:370,surface:'black',border:24,contrast:false,countdownColor:'#71cbf8',countdownSize:'full',queueEnabled:false,pickerEnabled:false,notesEnabled:false,notesPreview:false,friendsOLED:true,settingsOLED:true,
 dashboard:false,resume:false,almost:false,forgotten:false,unplayed:false,updated:false,quick:false,statusEnabled:false,statusShelf:true,badges:true,
 shelfOrder:'resume,almost,forgotten,unplayed,updated,quick,statusShelf',
 palette:false,carousel:false,rotate:false,bannerNote:false,bannerPosition:'top',alignment:'center',
 addGameOLED:true,chatOLED:false,menusOLED:false,downloadsOLED:false,propertiesOLED:false,achievementsOLED:false,notificationsOLED:false,toastsOLED:false};
 const enums={bannerPosition:['top','below'],alignment:['top','center','bottom','left','right'],accentMode:['artwork','custom','steam'],density:['native','compact','comfortable'],bannerSource:['recent','pinned'],surface:['black','raised'],countdownSize:['full','compact']};
 const ranges={radius:[0,18],pinnedApp:[0,4294967295],bannerHeight:[260,520],border:[0,70]};
 function validate(input,strict=false){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Settings must be a JSON object.');
  const result={...defaults};
  for(const k of Object.keys(defaults)){
   if(!Object.hasOwn(input,k))continue;
   const v=input[k];let valid=typeof v===typeof defaults[k];
   if(typeof v==='number')valid=valid&&Number.isFinite(v)&&Number.isInteger(v);
   if(k==='shelfOrder')valid=valid&&v.split(',').sort().join()===defaults.shelfOrder.split(',').sort().join();
   if(enums[k])valid=valid&&enums[k].includes(v);
   if(k==='color'||k==='countdownColor')valid=valid&&/^#[0-9a-f]{6}$/i.test(v);
   if(!valid){if(strict)throw Error('Invalid setting: '+k);continue;}
   result[k]=ranges[k]?Math.min(ranges[k][1],Math.max(ranges[k][0],v)):v;
  }
  return result;
 }
 const presets={enhanced:{...defaults,dashboard:true,resume:true,almost:true,carousel:true,palette:true},classic:{...defaults,accentMode:'steam',banner:false,details:false,corners:false,selection:false,motion:false,countdown:false,playCard:false}};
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
 let activePage='Appearance';
 const welcomeKey='steam-oled-welcome-v1';
 function firstRun(){
  try{return ![key,welcomeKey,'steam-oled-library-tools-v1','steam-oled-library-tools-v2'].some(k=>localStorage.getItem(k)!==null);}catch{return false;}
 }
 function dismiss(){
  document.getElementById('oled-welcome')?.remove();
  try{localStorage.setItem(welcomeKey,'1');}catch{}
 }
 function welcome(){
  if(!firstRun()||document.getElementById('oled-welcome'))return;
  const box=el('aside','oled-settings');box.id='oled-welcome';box.setAttribute('aria-label','Welcome to STEAM OLED');
  const skip=el('button',null,'Dismiss');skip.onclick=dismiss;
  const heading=el('div');heading.append(el('h2',null,'Welcome to STEAM OLED'),skip);
  box.append(heading,el('p',null,'You can change this anytime under OLED.'));
  for(const [id,name,detail] of [
   ['classic','Classic OLED','Black Steam windows with the standard Library layout.'],
   ['enhanced','Enhanced OLED','Recent games, two smart shelves, stats and Ctrl + K search.'],
   ['custom','Customize','Pick your own settings, one at a time.']
  ]){
   const choice=el('button','oled-choice',name);choice.append(el('small',null,detail));
   choice.onclick=()=>{
    if(id==='custom'){dismiss();open();return;}
    if(!firstRun()){dismiss();return;}
    if(update(schema.presets[id]))dismiss();
    else box.querySelector('p').textContent='Couldn’t save your choice. Your settings haven’t changed.';
   };box.append(choice);
  }
  box.onkeydown=e=>{if(e.key==='Escape')dismiss();};
  document.body.append(box);
 }
 const open=()=>{
  if(document.getElementById('oled-welcome'))dismiss();
  if(document.getElementById('oled-settings-dialog'))return;returnFocus=document.activeElement;
  const dialog=el('dialog','oled-settings');dialog.id='oled-settings-dialog';dialog.setAttribute('aria-labelledby','oled-settings-title');
  const header=el('div','oled-settings-header'),title=el('h2',null,'STEAM OLED');title.id='oled-settings-title';
  const done=el('button',null,'Done');done.type='button';done.onclick=close;header.append(title,done);dialog.append(header);
  const status=el('p','oled-settings-note');status.setAttribute('role','status');
  const searchWrap=el('div','oled-settings-search'),search=el('input'),clear=el('button',null,'Clear');
  search.type='search';search.placeholder='Search OLED settings';search.setAttribute('aria-label','Search OLED settings');clear.type='button';clear.onclick=()=>{search.value='';filterSettings();search.focus();};searchWrap.append(search,clear);dialog.append(searchWrap);
  const searchStatus=el('p','oled-settings-note');searchStatus.setAttribute('role','status');searchStatus.setAttribute('aria-live','polite');searchWrap.after(searchStatus);
  const nav=el('nav','oled-nav'),pane=el('div','oled-pane'),body=el('div','oled-body');
  nav.setAttribute('aria-label','OLED categories');
  header.insertBefore(searchWrap,done);body.append(nav,pane);dialog.append(body);
  const pages=new Map();
  const changed=el('button','oled-changes','Modified');changed.setAttribute('aria-pressed','false');
  changed.onclick=()=>{changed.setAttribute('aria-pressed',String(changed.getAttribute('aria-pressed')!=='true'));filterSettings();};
  header.insertBefore(changed,done);
  const changedOnly=()=>changed.getAttribute('aria-pressed')==='true';
  const wired=new WeakSet();
  function decorate(field){
   const k=field.name,label=field.closest('label'),different=prefs[k]!==schema.defaults[k];
   if(!wired.has(field)){
    wired.add(field);
    const wrap=el('div','oled-field'),reset=el('button','oled-single','↺');
    label.before(wrap);wrap.append(label,reset);
    const title=label.firstChild.firstChild.textContent;
    field.setAttribute('aria-label',title);reset.setAttribute('aria-label','Reset '+title);
    reset.title='Restore default · '+(field.tagName==='SELECT'?[...field.options].find(o=>o.value===String(schema.defaults[k]))?.textContent:schema.defaults[k]);
    reset.onclick=()=>{
     if(field.type==='checkbox')field.checked=schema.defaults[k];else field.value=String(schema.defaults[k]);
     if(field.oninput)field.oninput();
     field.dispatchEvent(new Event('change',{bubbles:true}));
     if(field.offsetWidth)field.focus();else changed.focus();
    };
   }
   label.parentElement.classList.toggle('modified',different);
   label.nextElementSibling.disabled=!different;
  }
  function filterSettings(){
   const words=search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
   const only=changedOnly(),filtering=only||!!words.length;
   const total=Object.keys(schema.defaults).filter(k=>prefs[k]!==schema.defaults[k]).length;
   changed.textContent='Modified · '+total;
   let count=0;
   for(const [name,{page,tab}] of pages){
    const selected=activePage===name;
    tab.setAttribute('aria-current',String(selected&&!filtering));
    const match=text=>words.every(w=>text.toLowerCase().includes(w));
    let hits=0;
    for(const child of page.querySelectorAll(':scope > :not(h3,.oled-order),.oled-order-line')){
     const field=child.querySelector('[name]');
     if(field)decorate(field);
     const k=field?.name||child.dataset.setting;
     const label=field?field.closest('label').querySelector('span').textContent+' '+field.name+' '+(field.tagName==='SELECT'&&k!=='pinnedApp'?field.textContent:''):child.textContent;
     const depends={color:prefs.accentMode==='custom',radius:prefs.corners,pinnedApp:prefs.bannerSource==='pinned',carousel:prefs.bannerSource==='recent',rotate:prefs.carousel&&prefs.bannerSource==='recent',hideActivity:prefs.focus,hideNews:prefs.focus,countdownColor:prefs.countdown,countdownSize:prefs.countdown,notesPreview:prefs.notesEnabled,badges:prefs.statusEnabled};
     const container=child.matches('label')?child.parentElement:child;
     container.hidden=(!filtering&&depends[k]===false)||(only&&(!k||prefs[k]===schema.defaults[k]))||
      (k==='shelfOrder'&&prefs[k]===schema.defaults[k])||
      (words.length>0&&(child.classList.contains('oled-reset')||!match(name+' '+label)));
     if(!container.hidden)hits++;
    }
    page.hidden=filtering?!hits:!selected;
    if(!page.hidden){count++;if(page.contains(pinned)&&!pinned.closest('.oled-field').hidden)loadGames();}
   }
   searchStatus.textContent=count?'':only?'No modified settings match.':'No matching settings. Try “banner”, “notes”, or “corners”.';
   clear.hidden=!words.length;pane.scrollTop=0;
  }
  pane.addEventListener('change',e=>{if(e.target.name){const y=pane.scrollTop;filterSettings();pane.scrollTop=y;}});
  search.oninput=filterSettings;clear.hidden=true;
  search.onkeydown=e=>{if(e.key==='Escape'&&search.value){e.preventDefault();e.stopPropagation();search.value='';filterSettings();}};
  const presetRow=el('div','oled-preset-row');for(const [name,label] of [['classic','Classic OLED'],['enhanced','Enhanced OLED']]){const b=el('button',null,label);b.type='button';b.onclick=()=>{if(update(schema.presets[name])){close();open();}};presetRow.append(b);}const presetInfo=el('div');presetInfo.append(presetRow,el('p','oled-settings-note','These presets reset all settings. Export your setup first.'));
  let section=dialog;
  const group=(name,description)=>{
   const page=el('section','oled-settings-group'),tab=el('button',null,name);
   tab.type='button';tab.onclick=()=>{activePage=name;changed.setAttribute('aria-pressed','false');search.value='';status.textContent='';filterSettings();};
   nav.append(tab);page.append(el('h3',null,name),el('p','oled-settings-note',description));pane.append(page);
   pages.set(name,{page,tab});section=page;
  };
  const row=label=>{const n=el('label','oled-setting-row');n.append(el('span',null,label));section.append(n);return n;};
  const descriptions={
   dashboard:'See playtime, storage and achievement progress on Home.',
   resume:'Return to games last played 2 weeks to 6 months ago.',
   almost:'Find games with 80–99% of achievements unlocked.',
   forgotten:'Revisit games you last played over 6 months ago.',
   unplayed:'See games you haven’t started yet.',
   updated:'See installed games updated in the last 30 days.',
   quick:'Add games from their pages for when you have a few minutes.',
   statusShelf:'Filter games by the status you set in Library tools.',
   queueEnabled:'Line up games on Home and drag them into play order.',
   pickerEnabled:'Get a random suggestion from the games you choose to include.',
   notesEnabled:'Save reminders and tips on each game’s page.',
   notesPreview:'Show your latest saved note below the play bar.',
   statusEnabled:'Mark a game as Playing, On Hold, Completed and more.',
   badges:'Show your status on Play Next and shelf covers.',
   palette:'Press Ctrl + K to find games, notes and Steam shortcuts.'
  };
  const toggle=(k,label)=>{
   const n=row(label),input=el('input');input.type='checkbox';input.checked=prefs[k];input.name=k;
   if(descriptions[k]){
    const help=el('small','oled-help',descriptions[k]);help.id='oled-help-'+k;
    n.firstChild.append(help);input.setAttribute('aria-label',label);input.setAttribute('aria-describedby',help.id);
   }
   input.onchange=()=>update({[k]:input.checked});n.append(input);
  };
  const select=(k,label,options)=>{const n=row(label),input=el('select');input.name=k;for(const [v,t] of options){const option=el('option',null,t);option.value=v;input.append(option);}input.value=String(prefs[k]);input.onchange=()=>update({[k]:typeof schema.defaults[k]==='number'?Number(input.value):input.value});n.append(input);};
  const range=(k,label,min,max,suffix)=>{const n=row(label),input=el('input'),out=el('output',null,prefs[k]+suffix);input.type='range';input.min=min;input.max=max;input.value=prefs[k];input.name=k;input.oninput=()=>{out.textContent=input.value+suffix;update({[k]:Number(input.value)});};n.append(input,out);};
  const picker=(k,label)=>{const n=row(label),input=el('input');input.type='color';input.value=prefs[k];input.name=k;input.oninput=()=>update({[k]:input.value});n.append(input);};
  group('Appearance','Adjust surfaces, spacing and outlines. Steam controls its action-button colors.');
  select('surface','Card surfaces',[['black','Pure OLED black'],['raised','Raised dark cards']]);range('border','Border visibility',0,70,'%');
  select('density','Spacing',[['native','Steam default'],['compact','Compact'],['comfortable','Comfortable']]);toggle('corners','Rounded corners');range('radius','Corner radius',0,18,' px');toggle('playCard','Separate Play / statistics card');
  select('accentMode','Accent source',[['artwork','Game artwork'],['steam','Steam blue'],['custom','Custom color']]);picker('color','Custom accent');toggle('selection','Accent selection highlights');toggle('contrast','Brighter secondary text');toggle('motion','Gentle motion');
  group('Library','Use the arrows to reorder shelves. Empty shelves stay hidden.');
  toggle('dashboard','Activity dashboard');
  const shelfNames={resume:'Continue Where You Left Off · 2 weeks to 6 months',almost:'Almost Completed · 80–99%',forgotten:'Forgotten Gems · over 6 months',unplayed:'Never Played',updated:'Recently Updated · last 30 days',quick:'Quick Sessions · mark your own short games',statusShelf:'Game status shelf · requires Game status'};
  const order=el('div','oled-order');section.append(order);
  function arrange(){
   order.replaceChildren();const keys=prefs.shelfOrder.split(',');
   keys.forEach((k,i)=>{
    const old=section;section=order;toggle(k,shelfNames[k].split(' · ')[0]);const line=order.lastElementChild;line.title=shelfNames[k];section=old;
    const wrap=el('div','oled-order-line');wrap.append(line);order.append(wrap);
    for(const delta of [-1,1]){
     const j=i+delta,b=el('button',null,delta<0?'↑':'↓');b.disabled=!keys[j];b.setAttribute('aria-label','Move '+shelfNames[k]+(delta<0?' up':' down'));
     b.onclick=()=>{[keys[i],keys[j]]=[keys[j],keys[i]];if(update({shelfOrder:keys.join(',')})){arrange();filterSettings();order.querySelector('[name="'+k+'"]').focus();}};wrap.append(b);
    }
   });
  }
  arrange();
  const resetOrder=el('button','oled-single-order','↺  Reset shelf order');resetOrder.dataset.setting='shelfOrder';
  resetOrder.onclick=()=>{if(update({shelfOrder:schema.defaults.shelfOrder})){arrange();filterSettings();}};
  section.append(resetOrder);
  const libraryGroup=section;
  group('Continue Playing','Display the last-played game or a pinned favorite. Missing artwork falls back to the title.');
  toggle('banner','Show banner');toggle('details','Shortcut & achievement progress');select('bannerSource','Banner game',[['recent','Last played'],['pinned','Pinned favorite']]);
  select('pinnedApp','Pinned game',[['0','Choose a game…']]);
  const pinned=section.querySelector('[name=pinnedApp]');
  function loadGames(){
   if(pinned.options.length>1)return;
   const apps=Array.from(window.opener?.appStore?.allApps||[]).filter(a=>a.app_type===1&&a.visible_in_game_list!==false&&!window.opener?.collectionStore?.BIsHidden?.(a.appid)).sort((a,b)=>String(a.display_name).localeCompare(b.display_name));
   const list=document.createDocumentFragment();
   for(const app of apps)list.append(new Option(app.display_name,String(app.appid)));
   if(prefs.pinnedApp&&!apps.some(a=>a.appid===prefs.pinnedApp))list.append(new Option('Pinned game unavailable on this account',String(prefs.pinnedApp)));
   pinned.append(list);pinned.value=String(prefs.pinnedApp);
  }
  pinned.value='0';range('bannerHeight','Banner height',260,520,' px');
  toggle('carousel','Browse five recent games');toggle('rotate','Rotate recent games every 15 seconds');toggle('bannerNote','Show latest saved note · requires Personal game notes');
  select('bannerPosition','Banner position',[['top','Top'],['below','Below OLED shelves']]);select('alignment','Artwork alignment',['center','top','bottom','left','right'].map(x=>[x,x[0].toUpperCase()+x.slice(1)]));
  group('Focus & releases','Hide distractions and adjust release countdowns.');
  toggle('focus','Enable Focus mode');toggle('hideNews','Hide What’s New');toggle('hideActivity','Hide game activity feed');
  section.append(el('p','oled-settings-note','Countdown uses Steam’s scheduled release. Early access may differ.'));toggle('countdown','Show release countdown');select('countdownSize','Countdown layout',[['full','Full width'],['compact','Compact']]);picker('countdownColor','Countdown heading color');
  group('Library tools','Optional additions, off by default. Turning them off keeps your saved queue and notes.');
  toggle('queueEnabled','Play Next queue');toggle('pickerEnabled','Game picker');toggle('notesEnabled','Personal game notes');toggle('notesPreview','Where I left off preview');
  toggle('statusEnabled','Game status');toggle('badges','Status badges on OLED covers');toggle('palette','Library search');
  group('Steam Windows','Choose which parts of Steam get the darker look.');
  for(const [key,title] of Object.entries({friends:'Friends window',settings:'Steam Settings',chat:'Chat conversations',menus:'Context menus',downloads:'Downloads',properties:'Game Properties',addGame:'Add Non-Steam Game',achievements:'Achievements',notifications:'Notification list',toasts:'Popup notifications'}))toggle(key+'OLED',title);

  group('Data & Backup','Library data includes Play Next, notes, statuses and Quick Sessions. Export settings separately.');
  const backupPage=section;
  const libraryBackup=el('button',null,'Library backup');libraryBackup.type='button';libraryBackup.onclick=()=>{if(window.__oledLibraryTools)window.__oledLibraryTools.backup();else status.textContent='Library tools are unavailable. Restart Steam after updating the theme.';};section.append(libraryBackup);
  const area=el('textarea','oled-settings-json');area.setAttribute('aria-label','Settings JSON to export or import');area.placeholder='Export here, or paste settings to import.';area.spellcheck=false;section.append(area);
  const buttons=el('div','oled-preset-row');
  const exportButton=el('button',null,'Export settings');exportButton.onclick=()=>{area.value=schema.exportText(prefs);area.focus();area.select();status.textContent='Settings exported. Copy the text or save the JSON file.';};
  const download=el('button',null,'Save JSON');download.onclick=()=>{const url=URL.createObjectURL(new Blob([schema.exportText(prefs)],{type:'application/json'}));const a=el('a');a.href=url;a.download='steam-oled-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Download requested. If Steam blocks it, use Export settings and copy the text.';};
  const importButton=el('button',null,'Import settings');importButton.onclick=()=>{try{if(update(schema.importText(area.value))){close();open();document.querySelector('#oled-settings-dialog > [role=status]').textContent='Settings imported successfully.';}}catch(e){status.textContent=e.message;}};
  buttons.append(exportButton,download,importButton);section.append(buttons);
  const file=el('input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Load a settings JSON file');file.onchange=async()=>{const f=file.files[0];if(!f)return;if(f.size>32768){status.textContent='File is too large (maximum 32 KB).';return;}area.value=await f.text();status.textContent='File loaded. Choose Import settings to apply it.';};section.append(file);
  const libraryRow=el('div','oled-backup-section'),settingsBox=el('div','oled-backup-section'),presets=el('div','oled-backup-section');
  libraryRow.append(el('h4',null,'Library data'),libraryBackup);
  libraryRow.classList.add('oled-inline');
  settingsBox.append(el('h4',null,'Theme settings'),area,buttons,file);
  presets.append(el('h4',null,'Presets'),presetInfo);
  backupPage.append(libraryRow,settingsBox,presets);
  group('What’s New','STEAM OLED 1.0.0');
  for(const [title,detail] of [
   ['Your Library at a glance','See playtime and progress, then arrange smart shelves around the games you care about.'],
   ['Continue Playing','Browse five recent games and put your latest reminder on the banner.'],
   ['Library search','Enable Ctrl + K in Library tools to find games, notes and shortcuts.'],
   ['Settings','Select Modified to see your changes. Use ↺ beside a setting to restore its default.']
  ]){const item=el('div','oled-backup-section');item.append(el('h4',null,title),el('p','oled-settings-note',detail));section.append(item);}
  group('About','STEAM OLED 1.0.0 · FalconFo');
  section.append(el('p','oled-settings-note','New in 1.0 — smart shelves, game status, five recent games, an activity dashboard and Ctrl + K.'));
  const copy=el('button',null,'Copy diagnostics');copy.onclick=async()=>{
   const info='STEAM OLED 1.0.0 · '+innerWidth+' × '+innerHeight+' · '+devicePixelRatio+'x · '+JSON.stringify(compatibility());
   try{await navigator.clipboard.writeText(info);status.textContent='Copied. No game names or notes included.';}catch{status.textContent=info;}
  };section.append(copy);
  for(const g of dialog.querySelectorAll('.oled-settings-group')){
   const names=[...g.querySelectorAll('[name]')].map(n=>n.name);if(!names.length)continue;
   if(g===libraryGroup)names.push('shelfOrder');
   const b=el('button','oled-reset','Reset '+g.querySelector('h3').textContent);
   b.onclick=()=>{if(update(Object.fromEntries(names.map(k=>[k,schema.defaults[k]])))){activePage=g.querySelector("h3").textContent;close();open();}};g.append(b);
  }
  const check=el('button',null,'Check compatibility');check.onclick=()=>{const c=compatibility();status.textContent=`Library: ${c.libraryData?'available':'unavailable'} · Artwork: ${c.artwork?'available':'unavailable'} · Release dates: ${c.releaseData?'available':'unavailable'} · Banner button: ${c.nativeButton}.`;};const actions=el('div','oled-actions');actions.append(copy,check);section.append(actions);

  pane.prepend(searchStatus);nav.append(el('small','oled-live','Changes apply immediately. No restart needed.'));dialog.append(status);filterSettings();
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
  const footer=document.querySelector('.BottomBar');if(footer&&!document.getElementById('oled-settings-button')){const b=el('button',null,'OLED');b.id='oled-settings-button';b.title='STEAM OLED settings';b.setAttribute('aria-label','STEAM OLED settings');b.onclick=open;footer.append(b);welcome();}
  if(!footer||prefs.accentMode!=='artwork')return;
  const img=[...document.querySelectorAll('.HeaderBackgroundImage img,.oled-continue-art')].find(i=>i.complete&&i.naturalWidth>0&&!/blur/i.test(i.src));
  const src=img?.currentSrc||'';if(src!==lastArt){lastArt=src;cachedColor=img?sample(img):'#58a6ed';color(cachedColor);}
 };
 const storage=e=>{if(e.key===welcomeKey)document.getElementById('oled-welcome')?.remove();if(e.key!==key)return;try{prefs=schema.validate(JSON.parse(e.newValue)||{});document.getElementById('oled-welcome')?.remove();apply();}catch{}};
 // React replaces the footer on navigation. Only react to new mounts and finished artwork.
 const mountObserver=new MutationObserver(records=>{
  if(seenCss&&document.getElementById('oled-settings-button'))return;
  if(records.some(r=>r.target.matches?.('.BottomBar')||[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('.BottomBar,.oled-continue-art,style,link')||n.querySelector('.BottomBar,.oled-continue-art')))))schedule();
 });
 function schedule(){if(!document.hidden&&!stopped&&!timer)timer=requestAnimationFrame(()=>{timer=0;tick();});}
 function loaded(e){if(!seenCss||prefs.accentMode==='artwork'&&e.target.matches?.('.HeaderBackgroundImage img,.oled-continue-art'))schedule();}
 const visibility=()=>{
  mountObserver.disconnect();cancelAnimationFrame(timer);timer=0;
  if(document.hidden||stopped)return;
  tick();
  if(document.title==='Steam'||document.querySelector('.BottomBar')||!document.title)mountObserver.observe(root,{childList:true,subtree:true});
 };
 document.addEventListener('load',loaded,true);
 window.addEventListener('oled-preferences-changed',schedule);
 const stop=()=>{stopped=true;visibility();document.removeEventListener('load',loaded,true);window.removeEventListener('oled-preferences-changed',schedule);window.removeEventListener('storage',storage);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',stop);close();document.getElementById('oled-settings-button')?.remove();document.getElementById('oled-welcome')?.remove();for(const k of [...flags,'accent','density','surface','countdownSize'])delete root.dataset['oled'+k[0].toUpperCase()+k.slice(1)];for(const k of properties)root.style.removeProperty(k);};
 window.__oledRefinements={get preferences(){return {...prefs};},update,open,stop,compatibility};
 window.addEventListener('storage',storage);document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',stop,{once:true});apply();visibility();
})();



