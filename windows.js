(()=>{
 'use strict';
 if(location.hostname!=='steamloopback.host')return;
 window.__oledWindows?.stop();
 const root=document.documentElement,key='steam-oled-preferences-v1';
 const features=['chat','menus','properties','achievements','downloads','notifications','toasts'];
 // Game Properties has a different title for every game. Its class can arrive after creation.
 const manager=document.title==='Steam'?window.opener?.g_PopupManager:null;
 const pending=new Map();
 let subscription,enabled=false,addGame=false,gameProps=false;
 const addCSS="/* Limited to the Add Non-Steam Game dialog, including localized titles. */\nhtml .DialogContent.b-TWrhXXcbw-,html .b-TWrhXXcbw- :is(.DialogContent_InnerWidth,.uOtlrDj-4uM-),html:has(.b-TWrhXXcbw-) :is(.title-area-highlight,.ModalPosition_TopBar){\n background:#000!important;border-color:#202931!important;box-shadow:none!important\n}\nhtml .b-TWrhXXcbw- .uOtlrDj-4uM- {box-shadow:inset 0 0 0 1px #202931!important}\nhtml .b-TWrhXXcbw- :is(.DialogInput,.js9L--AlcBg-,.DialogButton.Secondary,.DialogCheckbox:not(.Active)){\n background:#090e13!important;color:#d6e3ef!important;border-radius:4px;box-shadow:inset 0 0 0 1px #25323e!important\n}\nhtml .b-TWrhXXcbw- .js9L--AlcBg- {border-radius:5px 5px 0 0;color:#aebdca!important}\nhtml .b-TWrhXXcbw- .a7HNq2bJ93I-:is(:hover,:focus-within) {background:#0d1e2b!important;color:white!important}\nhtml .b-TWrhXXcbw- .DialogButton.Disabled {background:#0d1115!important;color:#82919e!important}\nhtml .b-TWrhXXcbw- :is(.DialogButton.Secondary,.DialogInput):is(:hover,:focus-visible){background:#102130!important;color:#fff!important;box-shadow:inset 0 0 0 1px #406684!important}\nhtml .b-TWrhXXcbw- .DialogInput::placeholder{color:#92a2b0;font-style:normal}\r\n";
 const propertyCSS="/* Steam Settings only. Removing the attribute restores the native palette. */\nhtml.MillenniumWindow_GameProperties {\n  --os-edge: #1a2026;\n  --os-control: #090d11;\n  --os-hover: #12212d;\n  --os-blue: #75caff;\n  background: #000 !important;\n}\nhtml.MillenniumWindow_GameProperties :is(body, .PageListColumn, .DialogContentTransition,\n  .DialogContent, .DialogContent_InnerWidth, .ModalPosition_Content, .ModalPosition,\n  .ModalDialogPopup, .title-area-highlight) {\n  background-color: #000 !important;\n  background-image: none !important;\n}\n\n/* Steam sets a separate dark hover color on the icon and its parent. */\nhtml.MillenniumWindow_GameProperties .PageListColumn {\n  box-shadow: inset -1px 0 var(--os-edge);\n}\nhtml.MillenniumWindow_GameProperties .PageListColumn .rB0bL-tvRQQ- {\n  color: #bcc6d0 !important;\n  border-radius: 5px;\n}\nhtml.MillenniumWindow_GameProperties .PageListColumn .rB0bL-tvRQQ- :is(.JQcvLkhr-Qg-, .E3HjqSjUVtk-) {\n  color: inherit !important;\n}\nhtml.MillenniumWindow_GameProperties .PageListColumn .rB0bL-tvRQQ-:is(:hover, :focus-visible, :focus-within) {\n  color: #fff !important;\n  background-color: var(--os-hover) !important;\n}\nhtml.MillenniumWindow_GameProperties .PageListColumn .rB0bL-tvRQQ-:is(.mSrabfQ3MsQ-, [aria-selected=\"true\"]) {\n  color: #fff !important;\n  background-color: #0b1d2b !important;\n  box-shadow: inset 3px 0 var(--os-blue);\n}\nhtml.MillenniumWindow_GameProperties .PageListColumn .rB0bL-tvRQQ-:is(:hover, :focus-within, .mSrabfQ3MsQ-) .JQcvLkhr-Qg- {\n  color: var(--os-blue) !important;\n}\n\n/* A single separator per row keeps long lists quiet. */\nhtml.MillenniumWindow_GameProperties .DialogContent :is(.kwxrGJQL5-4-, .qGe1GQebZIg-, .Shared_Radio_Group) {\n  background-color: #000 !important;\n  box-shadow: inset 0 -1px var(--os-edge);\n}\nhtml.MillenniumWindow_GameProperties .DialogContent .kwxrGJQL5-4-:is(:hover, :focus-within) {\n  background-color: #070b0f !important;\n}\n\n/* Keep primary actions, active choices, toggle tracks and storage meters native. */\nhtml.MillenniumWindow_GameProperties .DialogContent :is(.DialogButton.Secondary, .DialogDropDown,\n  .DialogInput, .TTZ9NSR4SCU-, [role=\"combobox\"], [role=\"radio\"][aria-checked=\"false\"],\n  .lTCTwzSuWec-:not(.wUV6ipJKOzY-)) {\n  background-color: var(--os-control) !important;\n  box-shadow: inset 0 0 0 1px #25313b !important;\n  border-radius: 5px;\n}\nhtml.MillenniumWindow_GameProperties .DialogContent :is(.DialogButton.Secondary, .DialogDropDown,\n  .DialogInput, .TTZ9NSR4SCU-, [role=\"combobox\"], [role=\"radio\"][aria-checked=\"false\"],\n  .lTCTwzSuWec-:not(.wUV6ipJKOzY-)):is(:hover, :focus-visible):not(.Disabled, :disabled, [aria-disabled=\"true\"]) {\n  color: #fff !important;\n  background-color: var(--os-hover) !important;\n  background-image: none !important;\n  box-shadow: inset 0 0 0 1px #395772 !important;\n}\nhtml.MillenniumWindow_GameProperties .DialogContent .lTCTwzSuWec-.wUV6ipJKOzY- {\n  background-color: #102232 !important;\n  box-shadow: inset 0 0 0 1px #36658a;\n}\nhtml.MillenniumWindow_GameProperties :is(.DialogButton, .DialogDropDown, .DialogInput,\n  [role=\"radio\"], [role=\"combobox\"], .rB0bL-tvRQQ-):focus-visible {\n  outline: 2px solid var(--os-blue) !important;\n  outline-offset: -2px;\n}\r\n";
 function inspect(popup){
  try{
   const w=popup.window;
   if(!w||w.closed||w.location.hostname!=='steamloopback.host')return;
   const doc=w.document,html=doc.documentElement;
   const paint=()=>{
    if(!html||!doc.head)return false;
    const props=html.classList.contains('MillenniumWindow_GameProperties');
    const modal=html.classList.contains('ModalDialogPopup');
    const mount=(id,css,on)=>{
     const style=doc.getElementById(id);
     if(!on){style?.remove();return;}
     if(!style){const next=doc.createElement('style');next.id=id;next.textContent=css;doc.head.append(next);}
    };
    mount('oled-properties-style',propertyCSS,props&&gameProps);
    mount('oled-add-style',addCSS,modal&&addGame);
    return props||modal&&(!gameProps||!!doc.querySelector('.b-TWrhXXcbw-'));
   };
   if(paint()||!enabled||pending.has(html)||!html)return;
   const finish=()=>{observer.disconnect();clearTimeout(timeout);pending.delete(html);};
   const observer=new MutationObserver(()=>{if(paint())finish();}),timeout=setTimeout(finish,5000);
   pending.set(html,finish);observer.observe(html,{attributes:true,attributeFilter:['class']});
  }catch{/* Cross-origin and closing windows are outside this theme. */}
 }
 function properties(props,add=false){
  if(!manager||(props===gameProps&&add===addGame))return;
  gameProps=props;addGame=add;
  const was=enabled;enabled=props||add;
  if(enabled&&!was)subscription=manager.AddPopupCreatedCallback?.(inspect);
  if(!enabled){
   if(typeof subscription==='function')subscription();else subscription?.unregister?.();
   subscription=null;for(const finish of pending.values())finish();
  }
  for(const popup of manager.GetPopups?.()||[])inspect(popup);
 }
 function apply(){
  let p={};try{p=window.__oledRefinements?.preferences||JSON.parse(localStorage.getItem(key)||'{}');}catch{}
  properties(p.propertiesOLED===true,p.addGameOLED!==false);
  const on=features.filter(k=>p[k+'OLED']===true);
  if(on.length)root.dataset.oledWindows=on.join(' ');else delete root.dataset.oledWindows;
  const name=window.name+' '+document.title;
  root.dataset.oledSurfaceType=/properties/i.test(name)?'properties':/achievements/i.test(name)?'achievements':/notificationtoasts/i.test(name)?'toasts':/notification/i.test(name)?'notifications':'';
 }
 const storage=e=>{if(!e.key||e.key===key)apply();};
 function stop(){
  properties(false);
  delete root.dataset.oledWindows;delete root.dataset.oledSurfaceType;
  window.removeEventListener('storage',storage);window.removeEventListener('oled-preferences-changed',apply);window.removeEventListener('pagehide',stop);
 }
 window.__oledWindows={stop,apply};
 window.addEventListener('storage',storage);window.addEventListener('oled-preferences-changed',apply);window.addEventListener('pagehide',stop);apply();
})();

