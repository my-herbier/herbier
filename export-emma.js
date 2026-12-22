/* Export pour Emma : lecture seule.
   Ne fait que LIRE localStorage. N'écrit rien, ne touche ni IndexedDB, ni la sauvegarde, ni l'édition. */
(function(){
"use strict";
var LAB={n:"Nom",t:"Type",i:"Icône",b:"Symptômes",m:"Maladies",e:"Émotions",tr:"Tradition",u:"Usage",p:"Précautions",x:"Notes",l:"Nom latin",pr:"Propriétés",co:"Constituants",sy:"Systèmes influencés",part:"Partie utilisée",prep:"Préparation",advice:"Conseil",id:"Identifiant",c:"Fiche personnelle",o:"Nom d’origine"};
function dec(s){return String(s).replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&amp;/g,"&")}
function hash(s){s=String(s);var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(16).padStart(8,"0")}
function slug(s){var r=String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,50);return(r||"x")+"-"+hash(s)}
function arr(v){return Array.isArray(v)?v:[]}
function obj(v){return v&&typeof v==="object"&&!Array.isArray(v)?v:{}}
function tg(){return Array.prototype.concat.apply([],arguments).filter(function(x){return x!=null&&x!==""}).map(function(x){return dec(x)})}
function isoDate(s){s=String(s==null?"":s).trim();var m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(m)return m[3]+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0");if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;return null}

async function build(toJpeg){
 var items=[],ids={},warn=[],photos=[],failed=[];
 function add(id,type,title,date,details,tags){var u=id,n=2;while(ids[u])u=id+"-"+n++;ids[u]=1;items.push({id:u,type:type,title:(String(title||"").slice(0,200))||"(sans titre)",date:date||null,details:details||"",tags:Array.from(new Set(tags||[]))})}
 function get(k,fb){var raw=null;try{raw=localStorage.getItem(k)}catch(e){warn.push("Lecture impossible : "+k)}
  if(raw===null)return fb;
  try{return JSON.parse(raw)}catch(e){warn.push("Donnée illisible ("+k+") : copiée telle quelle dans l’export.");add("herbier-brut-"+k,"note","Donnée illisible : "+k,null,raw,["brut"]);return fb}}
 function raw(k){try{return localStorage.getItem(k)}catch(e){return null}}
 function fmt(o,title,lab){var L=Object.assign({},LAB,lab||{});return Object.keys(o).map(function(k){var v=o[k];
  if(v===null||v===undefined||v===""||(Array.isArray(v)&&!v.length))return"";
  if(typeof v==="string"&&/^data:image\//.test(v)){photos.push({title:title,src:v});return(L[k]||k)+" : [photo, voir la note photo]"}
  if(Array.isArray(v))v=v.map(function(x){if(typeof x==="string"&&/^data:image\//.test(x)){photos.push({title:title,src:x});return"[photo]"}return typeof x==="object"?JSON.stringify(x):dec(x)}).join(", ");
  else if(typeof v==="object")v=JSON.stringify(v);else v=dec(v);
  return(L[k]||k)+" : "+v}).filter(Boolean).join("\n")}

 var C=arr(get("hc",[]));
 function nameOf(k){if(k.charAt(0)==="c"){var f=C.filter(function(x){return x&&"c"+x.id===k})[0];return f?dec(f.n||k):k}return dec(k.replace(/^b/,""))}

 /* Fiches créées par l’utilisateur */
 C.forEach(function(c){if(!c||typeof c!=="object")return;var nm=dec(c.n||"");
  add("herbier-fiche-"+(c.id!=null?c.id:hash(JSON.stringify(c))),"note",nm,null,fmt(c,nm),["fiche"].concat(tg(c.t,c.b||[],c.m||[],c.e||[])))});
 /* Modifications des fiches d’origine */
 var O=obj(get("ho",{}));Object.keys(O).forEach(function(k){var v=O[k];if(k==="__proto__"||!v||typeof v!=="object")return;
  add("herbier-modif-"+slug(k),"note","Modification de la fiche : "+k,null,"Fiche d’origine : "+k+"\n"+fmt(v,k),["fiche-modifiée"].concat(tg(v.t,v.b||[],v.m||[],v.e||[])))});
 /* Notes personnelles */
 var N=obj(get("hn",{}));Object.keys(N).forEach(function(k){var t=N[k];if(k==="__proto__"||typeof t!=="string"||!t.trim())return;
  add("herbier-note-"+slug(k),"note","Note sur : "+nameOf(k),null,dec(t),["note-perso"])});
 /* Favoris */
 arr(get("hf",[])).forEach(function(k){if(typeof k!=="string")return;add("herbier-favori-"+slug(k),"note","Favori : "+nameOf(k),null,"Fiche favorite : "+nameOf(k),["favori"])});
 /* Pensées gardées */
 arr(get("hpf",[])).forEach(function(t){if(typeof t!=="string"||!t.trim())return;add("herbier-pensee-"+hash(t),"note","Pensée gardée",null,dec(t),["pensée"])});
 /* Journal */
 arr(get("hj",[])).forEach(function(x){if(!x||typeof x!=="object")return;var ti=dec(x.i||"Journal"),d=isoDate(x.d);
  add("herbier-journal-"+hash([x.d,x.i,x.e,x.n].join("|")),"event",ti,d,fmt(x,ti,{d:"Date",i:"Élément",e:"Effet ressenti",n:"Notes"}),["journal"])});
 /* Profil de santé */
 var Hp=arr(get("hp",[]));if(Hp.length){var W=typeof WL!=="undefined"?WL:{};add("herbier-profil-sante","note","Profil de santé",null,"Critères cochés :\n"+Hp.map(function(k){return"- "+(W[k]||k)}).join("\n"),["profil-santé"])}
 /* Constitution (dosha) */
 var DS=obj(get("hdo",{}));
 [["n","herbier-dosha-nature","Questionnaire dosha : ma nature",typeof DQ_N!=="undefined"?DQ_N:null],["v","herbier-dosha-etat-actuel","Questionnaire dosha : état actuel",typeof DQ_V!=="undefined"?DQ_V:null]].forEach(function(z){
  var a=obj(DS[z[0]]),ks=Object.keys(a).sort(function(p,q){return p-q});if(!ks.length)return;
  add(z[1],"note",z[2],null,ks.map(function(q){var Q=z[3]&&z[3][q];return Q?Q[0]+" : "+Q[+a[q]+1]:"Question "+(+q+1)+" : réponse "+(+a[q]+1)}).join("\n"),["dosha"])});
 arr(get("hdh",[])).forEach(function(h){if(!h||!h.d||!Array.isArray(h.p))return;
  add("herbier-dosha-historique-"+h.d,"event","Dosha : état du jour",isoDate(h.d),"Vata "+h.p[0]+" %, Pitta "+h.p[1]+" %, Kapha "+h.p[2]+" %",["dosha","historique"])});
 /* Produits de l’école */
 arr(get("hprod",[])).forEach(function(p){if(!p||typeof p!=="object")return;var ti=dec((p.b||"")+" · "+(p.n||""));
  add("herbier-produit-"+(p.id!=null?slug(p.id):hash(JSON.stringify(p))),"note",ti,null,fmt(p,ti,{b:"Marque",n:"Produit",u:"Lien",c:"Ingrédients (fiches)",x:"Autres ingrédients",v:"Voies détox",t:"Note"}),["produit","école"].concat(tg(p.b)))});
 /* Réglages */
 var R=[];var rp=raw("hrp"),mo=raw("hmo"),md=raw("hmd");
 if(rp!==null)R.push("Climat choisi : "+(rp==="qc"?"Québec":rp==="cr"?"Costa Rica":rp));
 if(mo!==null)R.push("Décalage de pages du dictionnaire : "+mo);
 if(md!==null)R.push("Dictionnaire de Martel activé : "+(md==="1"?"oui":"non"));
 if(R.length)add("herbier-reglages","note","Réglages de l’app",null,R.join("\n"),["réglages"]);

 /* Photos (aucune n’est enregistrée par l’app actuelle, mais on les prend si elles existent) */
 for(var i=0;i<photos.length;i++){var p=photos[i],src=p.src;
  try{if(!/^data:image\/jpeg;base64,/i.test(src)){if(!toJpeg)throw 0;src=await toJpeg(src)}
   if(!/^data:image\/jpeg;base64,.{20,}/.test(src))throw 0;
   add("herbier-photo-"+hash(p.src),"note","Photo : "+p.title,null,src,["photo"])}
  catch(e){failed.push(p.title);warn.push("Photo illisible, non exportée : "+p.title)}}

 var out={app:"Herbier",exported_at:new Date().toISOString().replace(/\.\d{3}Z$/,"Z"),items:items};
 return{json:JSON.stringify(out,null,2),count:items.length,photos:photos.length-failed.length,failed:failed,warn:warn};
}

function toJpeg(src){return new Promise(function(ok,ko){var im=new Image();im.onload=function(){try{var c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;var g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0);ok(c.toDataURL("image/jpeg",.9))}catch(e){ko(e)}};im.onerror=ko;im.src=src})}

async function run(){
 var m=document.getElementById("emxMsg"),b=document.getElementById("emxBtn");
 if(b)b.disabled=true;m.textContent="Préparation du fichier…";
 try{
  var r=await build(toJpeg),d=new Date(),ds=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"),name="herbier-export-"+ds+".json";
  var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([r.json],{type:"application/json"}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href)},5000);
  var t="✅ "+r.count+" élément(s) exportés : "+name;
  t+=r.photos?"\n"+r.photos+" photo(s) incluse(s).":"\nAucune photo n’est enregistrée dans l’app, donc aucune n’est exportée.";
  if(r.warn.length)t+="\n⚠️ "+r.warn.join("\n⚠️ ");
  m.textContent=t;
 }catch(e){m.textContent="❌ L’export a échoué : "+((e&&e.message)||"erreur inconnue")+". Tes données n’ont pas été modifiées."}
 if(b)b.disabled=false;
}
if(typeof window!=="undefined")window.exportEmma=run;
if(typeof module!=="undefined")module.exports={build:build};
})();
