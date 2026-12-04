(() => {
  'use strict';
  if (location.hostname !== 'steamloopback.host') return;
  window.__oledHomeBanner?.stop();
  let timer, busy=false, signature='', generation=0, buttonRoot=null, nativeRuntime=null, stopped=false, status='Not checked';
  const unmountButton=()=>{buttonRoot?.unmount();buttonRoot=null;};
  const remove=()=>{unmountButton();document.getElementById('oled-continue')?.remove();signature='';generation++;};
  const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e;};
  const image=(element,urls,failed)=>{let index=0;const next=()=>{if(index===urls.length){element.remove();failed?.();return;}element.src=urls[index++];};element.onerror=next;next();};
  // Render Steam's own observable action component: it owns status, colors,
  // launch options, cancellation, Stop confirmation, updates and streaming.
  const mountButton=(slot,home,app,o)=>{
    const fallback=()=>{const b=node('button','oled-action-fallback','View in Library');b.type='button';b.onclick=()=>o.SteamClient.URL.ExecuteSteamURL('steam://nav/games/details/'+app.appid);return b;};
    try {
      if(!nativeRuntime){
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
    }catch(error){status="View in Library fallback";unmountButton();slot.replaceChildren(fallback());console.warn('[STEAM OLED] Using library action fallback',error);}
  };
  const tick=async()=>{
    if(stopped||document.hidden||busy)return;
    if(getComputedStyle(document.documentElement).getPropertyValue('--oled-home-enabled').trim()!=='1'){remove();return;}
    const preferences=window.__oledRefinements?.preferences||{banner:true,details:true};
    if(!preferences.banner){remove();return;}
    const home=document.querySelector('.LibraryHome');
    if(!home){remove();return;}
    const o=window.opener;
    if(!o?.appStore)return;
    const available=o.appStore.allApps.filter(a=>a.app_type===1&&a.visible_in_game_list!==false&&!o.collectionStore?.BIsHidden?.(a.appid));
    const app=preferences.bannerSource==='pinned'?available.find(a=>a.appid===preferences.pinnedApp):available.filter(a=>a.rt_last_time_played).sort((a,b)=>b.rt_last_time_played-a.rt_last_time_played)[0];
    if(!app){remove();return;}
    const installed=Array.from(app.per_client_data||[]).some(c=>c.installed);
    const achievements=o.appDetailsStore.GetAppDetails(app.appid)?.achievements;
    const sig=[app.appid,app.rt_last_time_played,app.minutes_playtime_forever,app.rt_custom_image_mtime,installed,preferences.details,preferences.bannerSource,achievements?.nAchieved,achievements?.nTotal].join(':');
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
      image(hero,urls('GetHeroImages','rgHeroImages','GetCustomHeroImageURLs'));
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
  window.__oledHomeBanner={refresh:safeTick,get status(){return status;},stop};
  window.addEventListener('pagehide',stop,{once:true});visibility();
})();
