(() => {
  'use strict';
  if (location.hostname !== 'steamloopback.host') return;
  window.__oledHomeBanner?.stop();
  let refreshAction,timer, busy=false, signature='', generation=0, buttonRoot=null, nativeRuntime=null, stopped=false, status='Not checked';
  const unmountButton=()=>{refreshAction=null;buttonRoot?.unmount();buttonRoot=null;};
  const remove=()=>{unmountButton();document.getElementById('oled-continue')?.remove();signature='';generation++;};
  const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e;};
  const image=(element,urls,failed)=>{let index=0;const next=()=>{if(index===urls.length){element.remove();failed?.();return;}element.src=urls[index++];};element.onerror=next;next();};
  // Steam moved the Library to ES modules. Keep only the action type from
  // a mounted play bar, never the game, props or component instance.
  let actionType;
  function rememberAction(){
    if(actionType)return;
    const bar=document.querySelector('.InPage,._6Skb7ujdQCY-');
    const slot=bar?.querySelector('._1U-YrJoaZK4-,.PlayButton');
    if(!slot)return;
    let f=slot[Object.keys(slot).find(k=>k.startsWith('__reactFiber$'))];
    for(;f;f=f.return){
      if(f.type?.prototype?.FocusActionButton && f.type.prototype.PerformAppAction &&
         f.return?.tag===11 && f.return.memoizedProps?.overview){
        actionType=f.return.type;return;
      }
      if(f.tag===5 && f.stateNode===bar)break;
      if(f.child && f.stateNode===slot){
        const child=f.child;
        if(child.tag===11 && child.child?.type?.prototype?.FocusActionButton &&
           child.child.type.prototype.PerformAppAction && child.memoizedProps?.overview){
          actionType=child.type;return;
        }
      }
    }
  }
  function heroURLs(o,app){
    const urls=[],d=o.appDetailsStore;
    try{if(app.rt_custom_image_mtime)urls.push(...[o.appStore.GetCustomHeroImageURLs(app)].flat());}catch{}
    try{urls.push(d.GetHeroImage?.(app)?.strHeroURL);}catch{}
    try{urls.push(...(d.GetHeroImages?.(app)?.rgHeroImages||[]));}catch{}
    try{urls.push(d.GetAppDetails?.(app.appid)?.libraryAssets?.strHeroURL);}catch{}
    try{urls.push(...(d.GetHeaderImages?.(app)||[]));}catch{}
    return [...new Set(urls.filter(u=>typeof u==='string'&&u))];
  }
  // On a cold start delegate only known local actions to Steam. Unknown,
  // remote and transitional states open Steam's own controls.
  function localAction(app){
    const client=app.selected_per_client_data;
    if(!client||!app.BIsPerClientDataLocal?.(client)||app.BIsAppBlocked?.())return '';
    if(client.display_status===11 && client.installed)return 'Play';
    if(client.display_status===9 && !client.installed)return 'Install';
    return '';
  }
  function actionFallback(slot,app,o){
    const b=node('button','oled-action-fallback');b.type='button';
    function update(){
      const action=localAction(app);
      if(b.dataset.action!==action){
        b.dataset.action=action;b.textContent=action||'View in Library';
      }
    }
    update();
    b.onclick=()=>{
      const action=localAction(app);
      if(action!==b.dataset.action){update();return;}
      const path=action==='Play'?'run/':action==='Install'?'install/':'nav/games/details/';
      o.SteamClient.URL.ExecuteSteamURL('steam://'+path+app.appid);
    };
    slot.replaceChildren(b);return update;
  }
  // Render Steam's own observable action component: it owns status, colors,
  // launch options, cancellation, Stop confirmation, updates and streaming.
  const mountButton=(slot,home,app,o)=>{
    try {
      if(actionType&&!nativeRuntime)nativeRuntime={React:o.SP_REACT,DOM:o.SP_REACTDOM,Component:actionType};
      if(!nativeRuntime){
        if(!o.webpackChunksteamui){refreshAction=actionFallback(slot,app,o);status="Steam URL action";return;}
        let requireModule;o.webpackChunksteamui.push([[`oled-native-action-${Date.now()}`],{},r=>{requireModule=r;}]);
        const id=Object.keys(requireModule.m).find(id=>{const source=String(requireModule.m[id]);return source.includes('m_elActionButtonRef')&&source.includes('bShowStreamingSelector');});
        const Component=id&&requireModule(id).aV;
        if(!Component)throw Error('Steam action component unavailable');
        nativeRuntime={React:o.SP_REACT,DOM:o.SP_REACTDOM,Component};
      }
      const {React,DOM,Component}=nativeRuntime;
      class ActionBoundary extends React.Component {
        constructor(props){super(props);this.state={failed:false};}
        static getDerivedStateFromError(){status="View in Library fallback";return {failed:true};}
        render(){return this.state.failed?React.createElement('button',{className:'oled-action-fallback',onClick:()=>o.SteamClient.URL.ExecuteSteamURL('steam://nav/games/details/'+app.appid)},'View in Library'):this.props.children;}
      }
      let element=React.createElement(ActionBoundary,null,React.createElement(Component,{overview:app,bShowStreamingSelector:true}));
      // Carry the current library's navigation, modal and focus contexts into
      // this small root so native dialogs/actions belong to the Steam window.
      let fiber=home[Object.keys(home).find(k=>k.startsWith('__reactFiber$'))];
      if(!fiber)throw Error('Steam library context unavailable');
      for(;fiber;fiber=fiber.return)if(fiber.tag===10)element=React.createElement(fiber.type,{value:fiber.memoizedProps.value},element);
      buttonRoot=DOM.createRoot(slot);buttonRoot.render(element);status="Native Steam component";
    }catch(error){status="View in Library fallback";unmountButton();refreshAction=actionFallback(slot,app,o);console.warn('[STEAM OLED] Using library action fallback',error);}
  };
  const tick=async()=>{
    if(stopped||document.hidden||busy)return;
    if(getComputedStyle(document.documentElement).getPropertyValue('--oled-home-enabled').trim()!=='1'){remove();return;}
    const preferences=window.__oledRefinements?.preferences||{banner:true,details:true};
    if(!preferences.banner){remove();return;}
    const home=document.querySelector('.LibraryHome,.-Jz-lDb1AVM-');
    if(!home){remove();rememberAction();return;}
    refreshAction?.();
    const o=window.opener;
    if(!o?.appStore)return;
    const available=o.appStore.allApps.filter(a=>a.app_type===1&&a.visible_in_game_list!==false&&!o.collectionStore?.BIsHidden?.(a.appid));
    const app=preferences.bannerSource==='pinned'?available.find(a=>a.appid===preferences.pinnedApp):available.filter(a=>a.rt_last_time_played).sort((a,b)=>b.rt_last_time_played-a.rt_last_time_played)[0];
    if(!app){remove();return;}
    const installed=Array.from(app.per_client_data||[]).some(c=>c.installed);
    const achievements=o.appDetailsStore.GetAppDetails(app.appid)?.achievements;
    const sig=[app.appid,app.rt_last_time_played,app.minutes_playtime_forever,app.rt_custom_image_mtime,installed,preferences.details,preferences.bannerSource,achievements?.nAchieved,achievements?.nTotal,o.appDetailsStore.GetAppDetails(app.appid)?.libraryAssets?.strHeroURL].join(':');
    if(sig===signature&&document.getElementById('oled-continue'))return;
    busy=true;const revision=++generation;
    try {
      if(!o.appDetailsStore.GetAppDetails(app.appid)?.libraryAssets)await Promise.race([o.appDetailsStore.RequestAppDetails(app.appid),new Promise(r=>setTimeout(r,2000))]);
      if(stopped||document.hidden||!home.isConnected||revision!==generation)return;
      const card=node('section','oled-continue');card.id='oled-continue';card.dataset.appid=String(app.appid);card.setAttribute('aria-label','Continue playing '+app.display_name);
      const hero=node('img','oled-continue-art');hero.alt='';card.append(hero);
      const content=node('div','oled-continue-content');card.append(content);
      content.append(node('div','oled-continue-label',preferences.bannerSource==='pinned'?'PINNED FAVORITE':'CONTINUE PLAYING'));
      const logo=node('img','oled-continue-logo');logo.alt=app.display_name;content.append(logo);
      const date=app.rt_last_time_played?new Date(app.rt_last_time_played*1000).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'Not played yet';
      content.append(node('div','oled-continue-meta',`${date} · ${((app.minutes_playtime_forever||0)/60).toFixed(1)} h played`));
      if(preferences.details){
        const a=o.appDetailsStore.GetAppDetails(app.appid)?.achievements;
        if(Number.isFinite(a?.nTotal)&&a.nTotal>0&&Number.isFinite(a.nAchieved)){
          const summary=node('div','oled-achievement-summary');summary.append(node('span',null,`${a.nAchieved} / ${a.nTotal} achievements`));
          const progress=document.createElement('progress');progress.max=a.nTotal;progress.value=a.nAchieved;progress.setAttribute('aria-label','Achievements unlocked');summary.append(progress);content.append(summary);
        }
      }
      const actions=node('div','oled-banner-actions'),actionSlot=node('div','oled-native-action');actions.append(actionSlot);content.append(actions);
      if(preferences.details){const view=node('button','oled-view-game','View game →');view.type='button';view.onclick=()=>o.SteamClient.URL.ExecuteSteamURL('steam://nav/games/details/'+app.appid);actions.append(view);}
      const urls=(method,key,custom)=>{let result=[];try{if(app.rt_custom_image_mtime){const c=o.appStore[custom](app);result.push(...(Array.isArray(c)?c:[c]));}}catch{}try{result.push(...o.appDetailsStore[method](app)[key]);}catch{}return [...new Set(result.filter(Boolean))];};
      image(hero,heroURLs(o,app));
      image(logo,urls('GetLogoImages','rgLogoImages','GetCustomLogoImageURLs'),()=>content.insertBefore(node('h2','oled-continue-title',app.display_name),content.children[1]));
      unmountButton();document.getElementById('oled-continue')?.remove();
      const anchor=home.closest('.Body.InnerContainer')||home.parentElement;
      anchor.prepend(card);signature=sig;mountButton(actionSlot,home,app,o);
    }catch(error){console.warn('[STEAM OLED] Recent-game banner unavailable',error);}finally{busy=false;}
  };
  const safeTick=()=>tick().catch(error=>{status='Unavailable';console.warn('[STEAM OLED] Banner unavailable',error);});
  const initialPreferences=window.__oledRefinements?.preferences||{};
  let preferenceSignature=JSON.stringify([initialPreferences.banner,initialPreferences.details,initialPreferences.bannerSource,initialPreferences.pinnedApp]);
  const preferencesChanged=()=>{const p=window.__oledRefinements?.preferences||{};const next=JSON.stringify([p.banner,p.details,p.bannerSource,p.pinnedApp]);if(next===preferenceSignature)return;preferenceSignature=next;generation++;visibility();};
  const visibility=()=>{clearInterval(timer);generation++;if(window.__oledRefinements?.preferences.banner===false){remove();return;}if(!document.hidden&&!stopped){safeTick();timer=setInterval(safeTick,2500);}};
  const stop=()=>{stopped=true;clearInterval(timer);window.removeEventListener('oled-preferences-changed',preferencesChanged);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',stop);remove();};
  window.addEventListener('oled-preferences-changed',preferencesChanged);document.addEventListener('visibilitychange',visibility);
  window.__oledHomeBanner={refresh:safeTick,heroURLs,actionFallback,rememberAction,get actionType(){return actionType;},get status(){return status;},stop};
  window.addEventListener('pagehide',stop,{once:true});visibility();
})();
