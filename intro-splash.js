/* Intro ConCiliar+PLUS: reproduzir uma vez ao abrir, sem interferir com auth ou demais telas. */
(function(){
"use strict";
const overlay=document.getElementById("conciliarVideoIntro");
const video=document.getElementById("conciliarIntroVideo");
if(!overlay||!video)return;
let closed=false;
let guard=null;
function finish(){
 if(closed)return;
 closed=true;
 if(guard!==null)clearTimeout(guard);
 overlay.classList.add("intro-finished");
 video.pause();
 setTimeout(function(){overlay.hidden=true;overlay.remove();},450);
}
video.addEventListener("ended",finish,{once:true});
video.addEventListener("error",finish,{once:true});
video.addEventListener("stalled",function(){if(video.readyState<2)finish();},{once:true});
if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches){finish();return;}
guard=setTimeout(finish,13000);
try{
 const playback=video.play();
 if(playback&&typeof playback.catch==="function")playback.catch(finish);
}catch(_){finish();}
})();
