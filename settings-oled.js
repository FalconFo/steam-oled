(() => {
 'use strict';
 if(location.hostname!=='steamloopback.host')return;
 window.__oledSettings?.stop();
 const root=document.documentElement,key='steam-oled-preferences-v1';
 function apply(){
  let enabled=true;try{enabled=JSON.parse(localStorage.getItem(key)||'{}')?.settingsOLED!==false;}catch{}
  if(enabled)root.dataset.oledSettings='true';else delete root.dataset.oledSettings;
 }
 const storage=e=>{if(e.key===key||e.key===null)apply();};
 const stop=()=>{delete root.dataset.oledSettings;window.removeEventListener('storage',storage);window.removeEventListener('oled-preferences-changed',apply);window.removeEventListener('pagehide',stop);};
 window.__oledSettings={stop,refresh:apply};
 window.addEventListener('storage',storage);window.addEventListener('oled-preferences-changed',apply);window.addEventListener('pagehide',stop,{once:true});apply();
})();
