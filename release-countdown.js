(() => {
  'use strict';
  if (location.hostname !== 'steamloopback.host') return;
  window.__oledReleaseCountdown?.stop();
  let timer, card, currentID=0, requestedAt=0, generation=0, stopped=false, pending=null;
  const cache=new Map(),dates=new Intl.DateTimeFormat(undefined,{dateStyle:'full',timeStyle:'long'});
  const remove=()=>{card?.remove();card=null;};
  const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e;};
  const context=bar=>{
    let fiber=bar[Object.keys(bar).find(k=>k.startsWith('__reactFiber$'))];
    for(;fiber;fiber=fiber.return)if(fiber.memoizedProps?.overview?.appid)return fiber.memoizedProps.overview;
  };
  const tick=async()=>{
    if(stopped||document.hidden)return;
    if(window.__oledRefinements?.preferences.countdown===false){generation++;remove();return;}
    if(getComputedStyle(document.documentElement).getPropertyValue('--oled-countdown-enabled').trim()!=='1'){remove();return;}
    const bar=document.querySelector('.InPage'),coming=bar?.querySelector('.ComingSoon');
    const app=bar&&context(bar);
    if(!coming||!app){remove();currentID=0;generation++;return;}
    if(currentID!==app.appid){remove();currentID=app.appid;requestedAt=0;generation++;}
    const id=currentID,token=generation;
    if(pending?.id===id)return;
    if(Date.now()-requestedAt>60000){
      const request={id};pending=request;
      requestedAt=Date.now();
      try{
        const store=window.opener?.StoreItemCache;
        if(!store?.GetApp?.(id)?.m_ReleaseInfo)await store?.QueueAppRequest(id,{include_release:true});
        if(stopped||document.hidden||token!==generation)return;
        const item=store?.GetApp(id);
        if(item?.m_ReleaseInfo)cache.set(id,{...item.m_ReleaseInfo});
      }catch{/* Keep Steam's own coming-soon label if release data is unavailable. */}
      finally{if(pending===request)pending=null;}
    }
    if(stopped||token!==generation||!bar.isConnected)return;
    const info=cache.get(id),timestamp=Number(info?.steam_release_date);
    // Month/quarter/year and custom display dates are not precise schedules.
    const dated=info?.is_coming_soon&&Number.isFinite(timestamp)&&timestamp>0&&
      !info.is_abridged_release_date&&!info.custom_release_date_message&&
      (!info.coming_soon_display||info.coming_soon_display==='date_full');
    if(!dated){remove();return;}
    if(!card||!card.isConnected){
      remove();card=node('section','oled-release-countdown');card.id='oled-release-countdown';
      card.setAttribute('aria-label',app.display_name+' scheduled release countdown');
      const heading=node('div','oled-release-heading','RELEASE COUNTDOWN');
      const grid=node('div','oled-release-digits');grid.setAttribute('role','timer');grid.setAttribute('aria-live','off');
      for(const unit of ['Days','Hours','Minutes','Seconds']){const cell=node('div','oled-release-unit');cell.append(node('strong','oled-release-value','00'),node('span','oled-release-label',unit));grid.append(cell);}
      card.append(heading,grid,node('div','oled-release-date'),node('div','oled-release-note','Standard Steam release · early access may differ'));
      bar.after(card);
    }
    const seconds=Math.max(0,Math.ceil((timestamp*1000-Date.now())/1000));
    const values=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
    card.querySelectorAll('.oled-release-value').forEach((e,i)=>{const value=String(values[i]).padStart(2,'0');if(e.textContent!==value)e.textContent=value;});
    const stamp=timestamp+'-'+!!seconds;
    if(card.dataset.stamp===stamp)return;
    card.dataset.stamp=stamp;
    card.querySelector('.oled-release-heading').textContent=seconds?'RELEASE COUNTDOWN':'SCHEDULED RELEASE TIME REACHED';
    card.querySelector('.oled-release-date').textContent=dates.format(new Date(timestamp*1000));
    card.querySelector('.oled-release-note').textContent=seconds?'Standard Steam release · early access may differ':'Waiting for Steam to unlock this game';
  };
  // Only a visible scheduled release needs a one-second clock.
  let frame=0;
  const safeTick=async()=>{
    await tick().catch(()=>remove());
    clearTimeout(timer);
    if(!stopped&&!document.hidden&&currentID&&wasEnabled&&!pending)
      timer=setTimeout(safeTick,card?.isConnected&&card.dataset.stamp.endsWith('-true')?1000:60000);
  };
  const watch=new MutationObserver(records=>{
    if(frame||records.every(r=>r.target.closest?.('[id^="oled-"],.oled-tools-dialog')))return;
    if(!currentID&&!records.some(r=>r.type==='attributes'?r.target.matches('.ComingSoon,.InPage'):
      [...r.addedNodes].some(n=>n.nodeType===1&&(n.matches('.InPage,.ComingSoon,style,link')||n.querySelector('.ComingSoon')))))return;
    const bar=document.querySelector('.InPage');
    if((bar?.querySelector('.ComingSoon')&&context(bar)?.appid||0)===currentID&&(!card||card.isConnected))return;
    frame=requestAnimationFrame(()=>{frame=0;safeTick();});
  });
  let wasEnabled=window.__oledRefinements?.preferences.countdown!==false;
  if(!window.__oledRefinements)try{wasEnabled=JSON.parse(localStorage.getItem('steam-oled-preferences-v1'))?.countdown!==false;}catch{}
  const changed=()=>{const enabled=window.__oledRefinements?.preferences.countdown!==false;if(enabled!==wasEnabled){wasEnabled=enabled;visibility();}};
  const visibility=()=>{
    clearTimeout(timer);watch.disconnect();cancelAnimationFrame(frame);frame=0;generation++;if(pending)requestedAt=0;pending=null;
    if(!wasEnabled||stopped){remove();currentID=0;return;}
    if(!document.hidden){watch.observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});safeTick();}
  };
  const stop=()=>{stopped=true;visibility();window.removeEventListener('pagehide',stop);window.removeEventListener('oled-preferences-changed',changed);document.removeEventListener('visibilitychange',visibility);};
  window.__oledReleaseCountdown={stop};window.addEventListener('oled-preferences-changed',changed);document.addEventListener('visibilitychange',visibility);
  visibility();window.addEventListener('pagehide',stop,{once:true});
})();

