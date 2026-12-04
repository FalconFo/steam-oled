(() => {
  'use strict';
  if (location.hostname !== 'steamloopback.host') return;
  window.__oledReleaseCountdown?.stop();
  let timer, card, currentID=0, requestedAt=0, generation=0, stopped=false, pending=false;
  const cache=new Map();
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
    if(!pending&&Date.now()-requestedAt>60000){
      pending=true;
      requestedAt=Date.now();
      try{
        const store=window.opener?.StoreItemCache;
        await store?.QueueAppRequest(id,{include_release:true});
        if(stopped||document.hidden||token!==generation){requestedAt=0;return;}
        const item=store?.GetApp(id);
        if(item?.m_ReleaseInfo)cache.set(id,{...item.m_ReleaseInfo});
      }catch{/* Keep Steam's own coming-soon label if release data is unavailable. */}
      finally{pending=false;}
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
    card.querySelector('.oled-release-heading').textContent=seconds?'RELEASE COUNTDOWN':'SCHEDULED RELEASE TIME REACHED';
    card.querySelector('.oled-release-date').textContent=new Intl.DateTimeFormat(undefined,{dateStyle:'full',timeStyle:'long'}).format(new Date(timestamp*1000));
    card.querySelector('.oled-release-note').textContent=seconds?'Standard Steam release · early access may differ':'Waiting for Steam to unlock this game';
  };
  const safeTick=()=>tick().catch(()=>remove());
  let wasEnabled=window.__oledRefinements?.preferences.countdown!==false;
  const changed=()=>{const enabled=window.__oledRefinements?.preferences.countdown!==false;if(enabled!==wasEnabled){wasEnabled=enabled;visibility();}};
  const visibility=()=>{clearInterval(timer);generation++;if(window.__oledRefinements?.preferences.countdown===false){remove();return;}if(!document.hidden&&!stopped){safeTick();timer=setInterval(safeTick,1000);}};
  const stop=()=>{stopped=true;generation++;clearInterval(timer);remove();window.removeEventListener('pagehide',stop);window.removeEventListener('oled-preferences-changed',changed);document.removeEventListener('visibilitychange',visibility);};
  window.__oledReleaseCountdown={stop};window.addEventListener('oled-preferences-changed',changed);document.addEventListener('visibilitychange',visibility);
  visibility();window.addEventListener('pagehide',stop,{once:true});
})();

