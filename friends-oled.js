(() => {
 'use strict';
 if(location.hostname!=='steamloopback.host')return;
 window.__oledFriends?.stop();
 const root=document.documentElement,key='steam-oled-preferences-v1';
 function apply(){
  let enabled=true;try{enabled=JSON.parse(localStorage.getItem(key)||'{}')?.friendsOLED!==false;}catch{}
  if(enabled)root.dataset.oledFriends='true';else delete root.dataset.oledFriends;
 }
 const storage=e=>{if(e.key===key||e.key===null)apply();};
 const stop=()=>{delete root.dataset.oledFriends;window.removeEventListener('storage',storage);window.removeEventListener('oled-preferences-changed',apply);window.removeEventListener('pagehide',stop);};
 window.__oledFriends={stop,refresh:apply};
 window.addEventListener('storage',storage);window.addEventListener('oled-preferences-changed',apply);window.addEventListener('pagehide',stop,{once:true});apply();
})();
