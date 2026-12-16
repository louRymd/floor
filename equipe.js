// L'équipe de Lou sur le téléphone : Octave, Apolline, Xavier, Tristan, Carla (16/12/2026).
// Lit le réglage « equipe » envoyé par le Mac ; chaque geste part dans « changements » (type « equipe »).
// Un envoi (invitation, réponse) ne part que sur un bouton, jamais en glissant.
const PERSOS={octave:['Octave','#2a2f36'],apolline:['Apolline','#8a6a3c'],tristan:['Xavier','#2f5d62'],xavier:['Tristan','#24365a'],carla:['Carla','#4a5f3c']};
const EQ=q=>(S.kv.equipe||{})[q]||{};
const plur=(n,s,p)=>n+' '+(n>1?(p||s+'s'):s);
const portrait=q=>`<img src="img/p-${q}.webp" alt="" draggable="false">`;
const visage=(q,n)=>`<span class="vis"><span class="rd" style="background:${PERSOS[q][1]}33"><img src="img/v-${q}.webp" alt=""></span>${n?`<i class="bd">${n>99?'99+':n}</i>`:''}</span>`;
// Lien vers le vrai profil : l'adresse www.linkedin.com est celle que l'iPhone confie à l'appli LinkedIn
const lienIn=u=>{const m=String(u||'').match(/linkedin\.com\/in\/([^/?#]+)/i);return m?'https://www.linkedin.com/in/'+m[1]+'/':''};
const boutonIn=(u,classe)=>{const l=lienIn(u);return l?`<a class="${classe||'li'}" href="${esc(l)}" target="_blank" rel="noopener"><b aria-hidden="true">in</b>Voir son LinkedIn</a>`:`<span class="${classe||'li'} sans">Pas de LinkedIn connu</span>`};

// Ce que Lou a déjà décidé ici et que le Mac n'a pas encore renvoyé
const dejaFait=cle=>{const l=S.attente.filter(a=>a.type==='equipe'&&a.valeur?.cle===cle).pop();return l&&!l.valeur.defait?l.valeur:null};
const geste=(v,local)=>changer('equipe',null,v,local);

// ---------- Xavier : la pile ----------
const PASSE=new Set(); // « plus tard » d'une personne pas encore dans l'outil : seulement pour cette visite
function profilsTri(pid,tard){
  const L=[],vus=new Set(EQ('tristan').tranches||[]),C=new Map(S.candidats.map(c=>[c.id,c]));
  if(!tard)for(const x of EQ('tristan').profils||[]){
    if(x.fiche)vus.add(x.fiche);
    if((pid&&x.poste!=pid)||!OUVERTS.includes(poste(x.poste)?.statut))continue;
    const cle='t:'+x.poste+':'+x.slug,c=x.fiche?C.get(x.fiche):null;
    if(dejaFait(cle)||PASSE.has(cle)||(x.fiche&&(!c||c.base!=='tri'||c.en_attente||c.poste_id!=x.poste)))continue;
    L.push({...x,cle,c,nom:c?nomC(c):x.nom,titre:c?[c.titre,c.entreprise].filter(Boolean).join(' · '):x.titre,ville:c?c.ville:x.ville,lien:x.lien||c?.linkedin});
  }
  const reste=aTrier(tard).filter(c=>(!pid||c.poste_id==pid)&&!vus.has(c.id)).sort(ordreTri).map(c=>({cle:'c:'+c.id,poste:c.poste_id,fiche:c.id,c,nom:nomC(c),titre:[c.titre,c.entreprise].filter(Boolean).join(' · '),ville:c.ville,lien:c.linkedin,groupe:1}));
  return L.filter(x=>!x.groupe).concat(reste,L.filter(x=>x.groupe));
}
const motTristan=x=>x.groupe===2?'Je l\'écarterais. Mais c\'est toi qui tranches.':x.groupe===1?'Pas encore contrôlé par moi. À toi de juger.':x.verdict==='excellent'?'Conforme. Les preuves sont dessous.':(x.manque||[]).length?`Possible. ${x.manque.length>1?x.manque.length+' points ne sont pas écrits':'Un point n\'est pas écrit'}.`:'Possible. J\'ai tout relu.';
function carteTri(x,dessous){
  if(dessous)return `<article class="carte-src dessous" aria-hidden="true"><header style="background:${PERSOS.tristan[1]}"></header></article>`;
  const c=x.c||{},pr=x.preuves||[],mq=x.manque||[];
  const parcours=c.parcours||(x.postes||[]).map(j=>`${j.t||''}${j.e?', '+j.e:''}${j.d||j.f?` (${j.d||'?'} à ${j.f||'?'})`:''}`).join('\n');
  return `<article class="carte-src" data-cle="${esc(x.cle)}">
    <header style="background:${PERSOS.tristan[1]}"><p><b>Xavier</b>${esc(motTristan(x))}</p>${portrait('tristan')}</header>
    <span class="tampon oui-t">OUI</span><span class="tampon non-t">NON</span>
    <div class="cs-id"><h3>${esc(x.nom)}</h3><p class="cs-poste">${esc(x.titre||'')||'&nbsp;'}</p><p class="cs-ville">${esc([x.ville,c.annees_exp?plur(+c.annees_exp,'an')+' d\'expérience':''].filter(Boolean).join(' · '))}</p>
      ${boutonIn(x.lien)}</div>
    <div class="cs-corps">
      ${x.raison?`<p class="cs-raison">${esc(x.raison)}</p>`:''}
      ${pr.map(([q,t])=>`<div class="cr"><span>${esc(q)}</span><b>${esc(t)}</b></div>`).join('')}
      ${mq.length?`<p class="cs-manque"><b>Pas écrit :</b> ${esc(mq.join(', '))}</p>`:''}
      ${!pr.length?grilleHtml(c):''}
      ${!x.raison&&c.note?`<p class="cs-raison">${esc(c.note)}</p>`:''}
      ${parcours?`<h4>Parcours</h4><p class="cs-parcours">${esc(parcours)}</p>`:'<p class="petit">Rien de lu sur son parcours : regarde son LinkedIn.</p>'}
    </div></article>`;
}
pages.sourcing=async pid=>{
  const tard=String(pid||'').endsWith('t');pid=parseInt(pid)||null;
  if(!pid){location.replace('#aujourdhui/tristan');return ''}
  const p=poste(pid);titre(p?(tard?'Plus tard · ':'')+titreP(p):'Xavier',true);
  if(PILE.pid!==pid||PILE.tard!==tard)PILE={pid,tard,fait:[]};
  const nt=aTrier(true).filter(c=>c.poste_id==pid).length;
  return `<p class="pile-tete"><b id="pilecompte"></b>${tard?`<a href="#sourcing/${pid}">Retour à la pile</a>`:nt?`<a href="#sourcing/${pid}t">${nt} mis de côté ›</a>`:''}</p>
    <div class="pile" id="pile"></div>
    <div class="bts-pile"><button class="btn sec" data-pile="non">Non</button>${tard?'':'<button class="btn sec" data-pile="tard">Plus tard</button>'}<button class="btn" data-pile="oui">Oui</button></div>
    <p class="pile-bas"><button class="lien" data-pile="annuler">↺ Annuler le dernier</button><button class="lien" data-pile="vivier">Ranger au vivier</button></p>`;
};
function dessinerPile(){
  const el=$('#pile');if(!el)return;
  const l=profilsTri(PILE.pid,PILE.tard);
  $('#pilecompte').textContent=l.length?plur(l.length,'profil')+' à trier':'';
  el.innerHTML=l.length?(l[1]?carteTri(l[1],true):'')+carteTri(l[0]):`<div class="pile-vide">${portrait('tristan')}<b>${PILE.tard?'Plus rien de côté.':'Pile vide. Zéro profil, j\'ai recompté.'}</b><a class="btn sec" href="#aujourdhui/tristan">Les autres postes</a></div>`;
  document.querySelectorAll('[data-pile]').forEach(b=>b.disabled=b.dataset.pile==='annuler'?!PILE.fait.length:!l.length||(b.dataset.pile==='vivier'&&!l[0].c));
  const haut=el.querySelector('.carte-src:not(.dessous)');if(haut)glisserCarte(haut);
}
function glisserCarte(k,fin=s=>decider(s>0?'oui':'non')){
  let x0=0,y0=0,dx=0,actif=false,vertical=false,pris=false;
  k.addEventListener('pointerdown',e=>{if(e.target.closest('a,button'))return;actif=true;vertical=pris=false;x0=e.clientX;y0=e.clientY;dx=0;k.style.transition='none'});
  k.addEventListener('pointermove',e=>{if(!actif||vertical)return;const nx=e.clientX-x0,dy=e.clientY-y0;
    if(!pris){if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(nx)){vertical=true;return}if(Math.abs(nx)<10)return;pris=true;try{k.setPointerCapture(e.pointerId)}catch{}}
    dx=nx;k.style.transform=`translateX(${dx}px) rotate(${dx/20}deg)`;
    k.querySelector('.oui-t').style.opacity=Math.max(0,Math.min(1,dx/90));k.querySelector('.non-t').style.opacity=Math.max(0,Math.min(1,-dx/90))});
  const retour=()=>{k.style.transition='transform .25s';k.style.transform='';k.querySelectorAll('.tampon').forEach(t=>t.style.opacity=0)};
  k.addEventListener('pointerup',()=>{if(!actif)return;actif=false;if(!pris||Math.abs(dx)<100)return retour();Promise.resolve(fin(dx>0?1:-1)).then(x=>{if(x===false)retour()})});
  k.addEventListener('pointercancel',()=>{if(actif){actif=false;retour()}});
}
const SUITE={oui:[{base:'process',etape:'À contacter',en_attente:0},'à contacter'],non:[{base:'ecarte',en_attente:0},'écarté'],tard:[{en_attente:1},'mis de côté pour plus tard'],vivier:[{base:'vivier',en_attente:0},'rangé au vivier']};
let OCCUPE=false;
async function decider(a){
  const k=document.querySelector('.carte-src:not(.dessous)');if(!k||OCCUPE)return;
  const x=profilsTri(PILE.pid,PILE.tard)[0];if(!x||x.cle!==k.dataset.cle)return dessinerPile();
  OCCUPE=true;
  const s=a==='oui'?1:a==='non'?-1:0;k.style.transition='transform .28s,opacity .28s';k.style.transform=s?`translateX(${s*130}%) rotate(${s*18}deg)`:'translateY(-30%) scale(.9)';k.style.opacity=0;
  const chezTristan=x.slug&&(a==='oui'||a==='non');
  try{
    if(chezTristan)await geste({agent:'tristan',action:'avis',cle:x.cle,poste:x.poste,slug:x.slug,lou:a});
    else if(x.c){const [vals,mot]=SUITE[a],avant={base:x.c.base,etape:x.c.etape??null,en_attente:x.c.en_attente||0};
      await changer('cand_maj',x.c.id,{vals,texte:`Tri sur le téléphone : ${mot}`},async()=>{await DB.maj('candidats',x.c.id,vals);Object.assign(x.c,vals)});x.avant=avant}
    else PASSE.add(x.cle);
    PILE.fait.push({x,a,chezTristan});
    toast(x.nom+(a==='oui'?(chezTristan?' : oui, Apolline lui écrit':' : à contacter'):a==='non'?' : non':a==='tard'?' : plus tard':' : au vivier'),a==='non'&&chezTristan?()=>pourquoi(x):annulerPile,a==='non'&&chezTristan?'Dire pourquoi':'Annuler');
    setTimeout(()=>{OCCUPE=false;dessinerPile()},240);
  }catch{OCCUPE=false;k.style.transform='';k.style.opacity=1}
}
async function annulerPile(){
  const d=PILE.fait.pop();if(!d)return;const {x,a}=d;
  try{
    if(d.chezTristan)await geste({agent:'tristan',action:'avis',cle:x.cle,poste:x.poste,slug:x.slug,lou:null,defait:1});
    else if(x.c){const vals={base:'tri',etape:x.avant.etape,en_attente:x.avant.en_attente};await changer('cand_maj',x.c.id,{vals,texte:`Tri sur le téléphone : « ${SUITE[a][1]} » annulé`},async()=>{await DB.maj('candidats',x.c.id,vals);Object.assign(x.c,vals)})}
    else PASSE.delete(x.cle);
    dessinerPile();toast(x.nom+' revient dans la pile');
  }catch{PILE.fait.push(d)}
}
function pourquoi(x){
  feuille(`<form id="fpq"><h3>Pourquoi non à ${esc(x.nom)} ?</h3><p class="petit">Xavier s'en sert pour son prochain tri.</p><textarea id="pqt" required placeholder="Trop loin, pas assez de management…"></textarea><div class="actions"><button class="btn">Lui dire</button><button type="button" class="btn sec" data-ferme>Fermer</button></div></form>`);
  $('#fpq').onsubmit=async e=>{e.preventDefault();const raison=$('#pqt').value.trim();if(!raison)return;try{await geste({agent:'tristan',action:'avis',cle:x.cle,poste:x.poste,slug:x.slug,lou:'non',raison});$('#feuille').close();toast('Xavier a noté')}catch{}};
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pile]');if(!b||b.disabled)return;b.dataset.pile==='annuler'?annulerPile():decider(b.dataset.pile)});

// ---------- Apolline : la pile de messages (gauche = trié, droite = plus tard) ----------
// Glisser n'envoie jamais rien. « Trié » et « plus tard » sont gardés sur ce téléphone ; un message réécrit redevient nouveau.
const ROLES={octave:'Vos messages et vos réponses',apolline:'Elle écrit aux candidats',tristan:'Il trie les profils',xavier:'Il cherche les profils',carla:'Elle repère les entreprises'};
const plurT=(n,s,p)=>n>1?p:s;
let TRI={};try{TRI=JSON.parse(localStorage.floor_tri||'{}')}catch{}
const garderTri=()=>{try{const L=Object.entries(TRI).sort((a,b)=>b[1].t-a[1].t).slice(0,600);localStorage.floor_tri=JSON.stringify(Object.fromEntries(L))}catch{}};
const signe=x=>{let h=0;for(const c of String(x.invitation||'')+(x.message||'')+(x.pourquoi||''))h=(h*31+c.charCodeAt(0))|0;return h};
const etatT=x=>TRI[x.cle]?.s===signe(x)?TRI[x.cle].e:'';
const pileM=k=>(k==='r'?reprA().map(x=>({...x,cle:'s:'+x.poste+':'+x.id})):pretsA()).filter(x=>etatT(x)!=='trie').sort((a,b)=>(etatT(a)==='vu')-(etatT(b)==='vu')||(TRI[a.cle]?.t||0)-(TRI[b.cle]?.t||0));
let PM={k:null,fait:[],passes:new Set()},OCM=false;
const resteM=()=>pileM(PM.k).filter(x=>!PM.passes.has(x.cle));
pages.messages=async k=>{
  k=k==='r'?'r':'m';if(PM.k!==k||!pages.messages.la)PM={k,fait:[],passes:new Set()};pages.messages.la=true;
  titre(k==='m'?'Messages à relire':'À recontacter',true);
  return `<p class="pile-tete"><b id="pilecompte"></b></p><div class="pile basse" id="pile"></div><div id="btsm"></div>`;
};
addEventListener('hashchange',()=>{if(!location.hash.startsWith('#messages'))pages.messages.la=false});
function carteM(x){
  const m=PM.k==='m',vu=etatT(x)==='vu',t=m?x[x.relation?'message':'invitation']||'':x.pourquoi||'';
  return `<article class="carte-src" data-cle="${esc(x.cle)}"><header style="background:${PERSOS.apolline[1]}"><p><b>Apolline</b>${vu?'Déjà vu. Je te le remets, tu me dis ?':m?'J\'ai écrit ça. Ça te va ?':'On la connaît déjà. Je lui écris ?'}</p>${portrait('apolline')}</header>
    <span class="tampon oui-t tard-t">PLUS TARD</span><span class="tampon non-t ${m?'trie-t':''}">${m?'TRIÉ':'NON'}</span>
    <div class="cs-id"><h3>${esc(x.nom)}</h3><p class="cs-poste">${esc([x.titre,x.entreprise].filter(Boolean).join(' · '))||'&nbsp;'}</p><p class="cs-ville">Pour : ${esc(nomP(x.poste))}</p>${boutonIn(x.lien)}</div>
    <div class="cs-corps">${x.victoire?`<p class="cs-manque">Victoire lui a déjà envoyé une invitation le ${dateFr(x.victoire)}.</p>`:''}${x.alerte?`<p class="cs-manque">${esc(x.alerte)}</p>`:''}${x.ailleurs?`<p class="cs-manque">Déjà en cours sur ${esc(x.ailleurs)}.</p>`:''}
      <p class="cs-raison">${esc(t)}</p>${x.histoire?`<h4>Votre histoire</h4><p class="cs-raison">${esc(x.histoire)}</p>`:''}${x.verifier?`<h4>À vérifier</h4><p class="cs-raison">${esc(x.verifier)}</p>`:''}</div></article>`;
}
const peutPartir=x=>{const n=[...String(x.invitation||'').trim()].length;return !x.relation&&!!lienIn(x.lien)&&n>0&&n<=300};
function dessinerM(){
  const el=$('#pile');if(!el||!$('#btsm'))return;
  const l=resteM(),x=l[0],m=PM.k==='m',tard=pileM(PM.k).length;
  $('#pilecompte').textContent=l.length?`Encore ${l.length}`:'';
  el.innerHTML=x?(l[1]?`<article class="carte-src dessous" aria-hidden="true"><header style="background:${PERSOS.apolline[1]}"></header></article>`:'')+carteM(x):`<div class="pile-vide">${portrait('apolline')}<b>${tard?`Fini ! ${plur(tard,'carte')} remise${tard>1?'s':''} à plus tard.`:'Tout est trié, bravo.'}</b>${tard?'<button class="btn" data-m="revoir">Les revoir</button>':''}<a class="btn sec" href="#aujourdhui/apolline">Retour à Apolline</a></div>`;
  $('#btsm').innerHTML=x?`<div class="bts-pile">${m?`<button class="btn sec" data-m="ouvrir">Modifier</button><button class="btn" data-m="${peutPartir(x)?'valider':'ouvrir'}">${peutPartir(x)?'Valider et envoyer':x.relation?'Copier et envoyer':'À corriger'}</button>`:`<button class="btn" data-m="reprendre" ${x.ailleurs?'disabled':''}>Oui, écris-lui</button>`}</div>
    <p class="pile-bas"><button class="lien" data-m="trie">‹ ${m?'Trié':'Non'}</button><button class="lien" data-m="annuler" ${PM.fait.length?'':'disabled'}>↺ Annuler</button><button class="lien" data-m="vu">Plus tard ›</button></p>`:'';
  const h=el.querySelector('.carte-src:not(.dessous)');if(h)glisserCarte(h,s=>gesteM(s>0?'vu':'trie'));
}
async function gesteM(a){
  if(a==='revoir'){PM.passes.clear();return dessinerM()}
  if(a==='annuler')return annulerM();
  if(OCM)return false;
  const k=document.querySelector('.carte-src:not(.dessous)'),x=resteM()[0];if(!k||!x||x.cle!==k.dataset.cle)return dessinerM();
  if(a==='ouvrir')return ouvrirMsg(x.cle);
  OCM=true;const avant=TRI[x.cle],m=PM.k==='m',d={x,a,avant};
  const base={agent:'apolline',cle:x.cle,poste:x.poste,nom:x.nom,...(m?{slug:x.slug,mode:'invitation'}:{id:x.id})};
  const s=a==='vu'?1:-1;k.style.transition='transform .28s,opacity .28s';k.style.transform=a==='valider'||a==='reprendre'?'translateY(-40%) scale(.9)':`translateX(${s*130}%) rotate(${s*18}deg)`;k.style.opacity=0;
  try{
    if(a==='valider')await geste({...base,action:'valider',texte:x.invitation.trim()});
    else if(a==='reprendre')await geste({...base,action:'reprendre'});
    else{TRI[x.cle]={e:a,s:signe(x),t:Date.now()};garderTri();
      // un « non » n'est transmis qu'après quelques secondes : le temps d'annuler
      if(a==='trie'&&!m)d.minuteur=setTimeout(()=>{d.parti=true;geste({...base,action:'non'}).then(()=>$('#toast').hidden=true).catch(()=>{delete TRI[x.cle];garderTri()})},5500)}
    PM.passes.add(x.cle);PM.fait.push(d);majBadge();
    toast(x.nom+({valider:` : validé, part ${EQ('apolline').depart||'au prochain créneau'}`,reprendre:' : Apolline lui écrit, tu reliras',vu:' : plus tard',trie:m?' : trié, rien n\'est envoyé':' : non'})[a],a==='reprendre'?null:annulerM);
    setTimeout(()=>{OCM=false;dessinerM()},240);
  }catch{OCM=false;k.style.transform='';k.style.opacity=1}
}
async function annulerM(){
  const d=PM.fait.at(-1);if(!d||OCM)return;const {x,a}=d;
  if(a==='reprendre'||d.parti)return toast('Trop tard pour annuler : fais-le sur le Mac');
  try{
    if(a==='valider')await geste({agent:'apolline',cle:x.cle,poste:x.poste,slug:x.slug,nom:x.nom,action:'retirer',defait:1});
    clearTimeout(d.minuteur);if(d.avant)TRI[x.cle]=d.avant;else delete TRI[x.cle];garderTri();
    PM.fait.pop();PM.passes.delete(x.cle);
    if($('#btsm'))dessinerM();else{afficher.garde=true;afficher()}majBadge();toast(x.nom+' revient dans la pile');
  }catch{}
}

// ---------- Octave : les candidats marqués « a répondu » ou « à appeler » dont on n'a plus de trace (gauche = classé, droite = plus tard) ----------
const restes=()=>{const o=c=>c.etape==='À contacter'?0:c.etape==='RDV'?1:c.etape==='Présenté'?2:c.suivi==='À appeler'?4:3;
  return S.candidats.filter(c=>A_TRAITER.includes(c.suivi)&&c.base!=='tri'&&c.etape!=='Out'&&OUVERTS.includes(poste(c.poste_id)?.statut)).sort((a,b)=>(TRI['r:'+a.id]?.t||0)-(TRI['r:'+b.id]?.t||0)||o(a)-o(b)||String(b.dernier_contact||'').localeCompare(String(a.dernier_contact||'')))};
const motR=c=>({'À contacter':'A pris contact avec vous. Aucune réponse de votre part n\'est notée.','RDV':'Vous deviez vous parler, ou c\'est fait. Aucune suite n\'est notée.','Présenté':'Dossier présenté au client. Aucune suite n\'est notée.'})[c.etape]||({'À appeler':'Contacté, puis noté « à appeler ». Aucun appel n\'est noté.','Brouillon prêt':'Un message était prêt. Aucun envoi n\'est noté.'})[c.suivi]||'Noté « a répondu ». Aucune suite n\'est notée.';
let PR={fait:[],passes:new Set()},OCR=false;
pages.restes=async()=>{if(!pages.restes.la)PR={fait:[],passes:new Set()};pages.restes.la=true;titre('Candidats sans suite',true);return '<p class="pile-tete"><b id="pilecompte"></b></p><div class="pile basse" id="pile"></div><div id="btsr"></div>'};
addEventListener('hashchange',()=>{if(location.hash!=='#restes')pages.restes.la=false});
const resteR=()=>restes().filter(c=>!PR.passes.has(c.id));
function dessinerR(){
  const el=$('#pile');if(!el||!$('#btsr'))return;const l=resteR(),c=l[0],tard=restes().length;
  $('#pilecompte').textContent=c?`Encore ${l.length}`:'';
  el.innerHTML=c?(l[1]?`<article class="carte-src dessous" aria-hidden="true"><header style="background:${PERSOS.octave[1]}"></header></article>`:'')+`<article class="carte-src" data-cle="${c.id}"><header style="background:${PERSOS.octave[1]}"><p><b>Octave</b>${c.dernier_contact?`Sans nouvelles notées depuis le ${dateFr(String(c.dernier_contact).slice(0,10)).replace(/\.$/,'')}.`:'Je n\'ai aucune date à vous donner.'}</p>${portrait('octave')}</header>
    <span class="tampon oui-t tard-t">PLUS TARD</span><span class="tampon non-t trie-t">CLASSÉ</span>
    <div class="cs-id"><h3>${esc(nomC(c))}</h3><p class="cs-poste">${esc([c.titre,c.entreprise].filter(Boolean).join(' · '))||'&nbsp;'}</p><p class="cs-ville">Pour : ${esc(nomP(c.poste_id))}</p>${boutonIn(c.linkedin)}</div>
    <div class="cs-corps"><p class="cs-raison">${esc(motR(c))}</p><div id="traces"></div></div></article>`:`<div class="pile-vide">${portrait('octave')}<b>${tard?`Terminé, Lou. ${plur(tard,'dossier')} pour plus tard.`:'Tout est classé, Lou.'}</b><a class="btn sec" href="#aujourdhui/octave">Retour à Octave</a></div>`;
  $('#btsr').innerHTML=c?`<div class="bts-pile"><button class="btn" data-cand="${c.id}">Appeler, écrire, noter…</button></div><p class="pile-bas"><button class="lien" data-r="classe">‹ Classé</button><button class="lien" data-r="annuler" ${PR.fait.length?'':'disabled'}>↺ Annuler</button><button class="lien" data-r="tard">Plus tard ›</button></p>`:'';
  const h=el.querySelector('.carte-src:not(.dessous)');if(!h)return;glisserCarte(h,s=>gesteR(s>0?'tard':'classe'));
  DB.ou('activites','candidat_id',c.id,'date').then(N=>{const z=$('#traces');if(!z||h!==el.querySelector('.carte-src:not(.dessous)'))return;
    const L=N.filter(n=>/linkedin|mail|appel|t.l.phone/i.test((n.type||'')+' '+(n.origine||''))||n.origine==='Lou').slice(0,3);z.innerHTML=L.length?`<h4>Vos derniers échanges</h4>${L.map(n=>`<div class="cr"><span>${dateFr(String(n.date||'').slice(0,10))}${n.type?' · '+esc(n.type):''}</span>${esc(String(n.texte||'').slice(0,260))}</div>`).join('')}`:'<p class="petit">Aucun échange noté ici. Le détail est peut-être sur le Mac.</p>'}).catch(()=>{});
}
async function gesteR(a){
  if(OCR)return false;
  if(a==='annuler'){const d=PR.fait.at(-1);if(!d)return;const c=S.candidats.find(x=>x.id===d.id);
    try{if(d.a==='classe')await changer('suivi',d.id,{suivi:d.avant,avant:''},async()=>{await DB.maj('candidats',d.id,{suivi:d.avant});c.suivi=d.avant});else{delete TRI['r:'+d.id];garderTri()}
      PR.fait.pop();PR.passes.delete(d.id);if($('#btsr'))dessinerR();else{afficher.garde=true;afficher()}toast(nomC(c)+' revient dans la pile')}catch{}return}
  const c=resteR()[0],k=document.querySelector('.carte-src:not(.dessous)');if(!c||!k||k.dataset.cle!=c.id)return dessinerR();
  OCR=true;const s=a==='tard'?1:-1,avant=c.suivi;k.style.transition='transform .28s,opacity .28s';k.style.transform=`translateX(${s*130}%) rotate(${s*18}deg)`;k.style.opacity=0;
  try{
    if(a==='classe')await changer('suivi',c.id,{suivi:'',avant},async()=>{await DB.maj('candidats',c.id,{suivi:''});c.suivi=''});
    else{TRI['r:'+c.id]={e:'vu',s:0,t:Date.now()};garderTri()}
    PR.passes.add(c.id);PR.fait.push({id:c.id,a,avant});toast(nomC(c)+(a==='classe'?' : classé':' : plus tard'),()=>gesteR('annuler'));
    setTimeout(()=>{OCR=false;dessinerR()},240);
  }catch{OCR=false;k.style.transform='';k.style.opacity=1}
}

// ---------- Tristan : un poste, un choix (droite = on continue, gauche = pas cette fois) ----------
const MOT_S={continuer:'On continue',boost:'Coup de boost',sauter:'Pas cette fois',arreter:'En pause',reprendre:'Repris'};
let PX={seul:null,fait:[]},OCX=false;
pages.regler=async id=>{PX={seul:+id||null,fait:PX.fait};titre('Sourcing '+quandS()+' à 10h',true);return `<p class="pile-tete"><b id="pilecompte"></b></p><div class="pile mini" id="pile"></div><div id="btsx"></div>`};
const resteX=()=>PX.seul?[poste(PX.seul)].filter(Boolean):aRegler();
function carteX(p){
  const {c,pour}=choixSourcing(),H=S.kv.sourcing_choix||{},j=Object.keys(H).filter(d=>d<pour&&H[d][p.id]).sort().pop(),x=(EQ('xavier').postes||[]).find(y=>y.id==p.id),t=profilsTri(p.id,false).length,ch=((S.kv.suivi?.extras||{})[p.id]?.candidats||[]).filter(y=>!['Placé','Arrêté'].includes(y.statut)).length;
  const L=[[ch,'chez le client'],[t,plurT(t,'profil à trier','profils à trier')],[x?.a_lire||0,'parcours à lire']];
  return `<article class="carte-src" data-cle="${p.id}"><header style="background:${PERSOS.xavier[1]}"><p><b>Tristan</b>${c[p.id]?'Tu avais dit « '+MOT_S[c[p.id]].toLowerCase()+' ». Tu changes ?':'Celui-là, j\'en fais quoi ?'}</p>${portrait('xavier')}</header>
    <span class="tampon oui-t">ON CONTINUE</span><span class="tampon non-t">PAS CETTE FOIS</span>
    <div class="cs-corps"><h3>${esc(titreP(p))}</h3><p class="cs-ville">${esc([clientCourt(p),lieuP(p)].filter(Boolean).join(' · '))}</p>
      <div class="trio">${L.map(([n,l])=>`<div><b>${n.toLocaleString('fr-FR')}</b><small>${l}</small></div>`).join('')}</div>
      <p class="petit">${j?`La dernière fois (${dateFr(j)}) : ${MOT_S[H[j][p.id]].toLowerCase()}.`:''}</p></div></article>`;
}
function dessinerX(){
  const el=$('#pile');if(!el||!$('#btsx'))return;
  const l=resteX(),p=l[0];$('#pilecompte').textContent=PX.seul||!l.length?'':`Encore ${plur(l.length,'poste')}`;
  el.innerHTML=p?(l[1]?`<article class="carte-src dessous" aria-hidden="true"><header style="background:${PERSOS.xavier[1]}"></header></article>`:'')+carteX(p):`<div class="pile-vide">${portrait('xavier')}<b>Super, je sais quoi faire !</b><a class="btn" href="#aujourdhui/xavier">Voir mes choix</a></div>`;
  $('#btsx').innerHTML=p?`<div class="quatre"><button class="btn boost" data-x="boost">Coup de boost</button><button class="btn" data-x="continuer">On continue ›</button><button class="btn sec" data-x="arreter">Mettre en pause</button><button class="btn sec" data-x="sauter">‹ Pas cette fois</button></div>
    ${!PX.seul&&l.length>1?`<p class="pile-bas" style="justify-content:center"><button class="lien" data-x="tous">On continue pour les ${l.length} d'un coup</button></p>`:''}`:'';
  const h=el.querySelector('.carte-src:not(.dessous)');if(h)glisserCarte(h,s=>gesteX(s>0?'continuer':'sauter'));
}
async function gesteX(a){
  if(OCX)return false;const l=resteX(),p=l[0],k=document.querySelector('.carte-src:not(.dessous)');if(!p||!k)return;
  OCX=true;
  try{
    if(a==='tous'){for(const q of l)if(!await reglerSourcing(q.id,'continuer'))break;toast('C\'est noté : on continue partout');return dessinerX()}
    if(!await reglerSourcing(p.id,a))return false;
    const s=a==='sauter'?-1:a==='continuer'?1:0;k.style.transition='transform .28s,opacity .28s';k.style.transform=s?`translateX(${s*130}%) rotate(${s*18}deg)`:a==='boost'?'translateY(-60%) scale(1.04)':'translateY(40%) scale(.9)';k.style.opacity=0;
    const seul=PX.seul;toast(titreP(p)+' : '+MOT_S[a].toLowerCase(),a==='arreter'?null:()=>{location.hash='#regler/'+p.id},'Changer');
    setTimeout(()=>{if(seul)location.hash='#aujourdhui/xavier';else dessinerX()},240);
  }finally{OCX=false}
}
// Le rappel : le Mac fait sonner le téléphone à 18h, puis à 9h s'il reste des postes sans choix
const CLE_RAPPEL='BFdM38SJnLOZgHKcZKsqSQP0sdyWnJa7NaL40eKzssp9mkqTx-80P8ZDbbESrhzKsewV9u66YHNqsq1eAj5Mhf8';
const rappelOK=()=>localStorage.floor_rappel==='1'&&'Notification' in window&&Notification.permission==='granted';
const boutonRappel=()=>rappelOK()?'<p class="petit">Rappel activé : à 18h, puis à 9h s\'il manque des choix.</p>':'<button class="btn sec" id="rappel" style="width:100%;margin:10px 0 4px">Me le rappeler tous les jours</button>';
async function activerRappel(){
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window))return toast('Ouvre Floor depuis son icône sur l\'écran d\'accueil, puis réessaie');
  if(await Notification.requestPermission()!=='granted')return toast('Refusé : autorise Floor dans Réglages, Notifications');
  try{
    const r=await navigator.serviceWorker.ready,c=Uint8Array.from(atob(CLE_RAPPEL.replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0));
    const a=await r.pushManager.getSubscription()||await r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:c});
    await geste({agent:'xavier',action:'rappel',cle:'x:rappel',adresse:a.endpoint,defait:1});localStorage.floor_rappel='1';
    toast('C\'est noté, je te le rappellerai');afficher.garde=true;afficher();
  }catch(e){console.error(e);toast('Le rappel n\'a pas pu être activé')}
}

// ---------- Carla : ce que l'équipe se transmet, sans les réponses faites à Lou ----------
function entreEux(){const L=[];for(const q of ['carla','xavier'])for(const [pid,f] of Object.entries(EQ(q).chat||{}))f.forEach((m,i)=>{if(m.qui!=='lou'&&m.statut!=='cours'&&m.statut!=='erreur'&&f[i-1]?.qui!=='lou'&&poste(pid))L.push({...m,q,pid})});
  return L.sort((a,b)=>b.id-a.id).filter((m,i,T)=>T.findIndex(y=>y.texte.slice(0,140)===m.texte.slice(0,140))===i)}

// ---------- l'accueil : l'équipe ----------
function feuille(h){const f=$('#feuille');f.onclick=null;f.innerHTML=h;if(!f.open)f.showModal();f.scrollTop=0}
const msgsA=()=>(EQ('apolline').messages||[]).map(m=>({...m,cle:'a:'+m.poste+':'+m.slug})).filter(m=>{const d=dejaFait(m.cle);if(d?.action==='valider'){m.statut='valide';m.invitation=d.texte;m.depart=m.depart||EQ('apolline').depart}if(d?.action==='explique')m.statut='cours';return d?.action!=='envoye'});
const pretsA=()=>msgsA().filter(m=>m.statut==='pret'&&!m.bloque);
const reprA=()=>(EQ('apolline').reprendre||[]).filter(x=>!dejaFait('s:'+x.poste+':'+x.id)&&poste(x.poste)?.statut==='Sourcing en cours');
const cartesO=()=>{const n=local().slice(0,19);return (EQ('octave').cartes||[]).filter(x=>!dejaFait('o:'+x.id)&&(!x.rappel_le||x.rappel_le<=n))};
const attendent=()=>({octave:cartesO().length,apolline:pileM('m').length+pileM('r').length,xavier:aRegler().length,tristan:profilsTri(null,false).length});
function phrase(q,n){
  if(!S.kv.equipe)return q==='octave'?'J\'attends des nouvelles du Mac, Lou.':'J\'attends des nouvelles du Mac.';
  if(q==='octave'){const c=EQ('octave').caches;return n?(n>1?`${n} questions requièrent votre attention, Lou.`:'Une question requiert votre attention, Lou.'):c?(c>1?`${c} sujets vous attendent sur le Mac. Rien ici.`:'Un sujet vous attend sur le Mac. Rien ici.'):'Tout est en ordre de mon côté, Lou.'}
  if(q==='apolline'){const m=pileM('m').length;return m?(m>1?`${m} messages prêts. On les passe en revue ?`:'Un message prêt. Tu me dis ?'):n?`${plur(n,'personne')} à rappeler. J'ai de quoi les convaincre.`:'Rien à valider. Donne-moi un oui et j\'écris.'}
  if(q==='tristan'){const x=profilsTri(null,false).filter(y=>y.verdict==='excellent').length;return n?`${n} à trier${x?`, dont ${x} excellent${x>1?'s':''}`:''}. J'ai recompté.`:'Pile vide. Zéro profil, j\'ai recompté.'}
  if(q==='xavier'&&n)return `${quandS()[0].toUpperCase()+quandS().slice(1)} à 10h, je travaille sur quoi ? ${n>1?n+' postes attendent':'Un poste attend'} ton choix.`;
  if(q==='xavier'){const r=(EQ('xavier').postes||[]).reduce((a,p)=>a+p.a_lire,0);return r?`Il me reste ${r.toLocaleString('fr-FR')} parcours à lire, et j'ai encore faim !`:'Tout est lu ! Donne-moi une nouvelle piste !'}
  const t=(EQ('carla').postes||[]).reduce((a,p)=>a+p.entreprises,0);return t?`J'ai ${t.toLocaleString('fr-FR')} entreprises à l'œil. Il t'en manque une ? Dis-moi !`:'Ma carte est vide, et ça m\'énerve !';
}
const ligneE=(attr,t,s,go)=>`<button class="lg" ${attr}><span><b>${esc(t)}</b><small>${esc(s)}</small></span>${go?`<span class="go">${esc(go)}</span>`:''}</button>`;
const nomP=i=>poste(i)?titreP(poste(i)):'';
function corpsPerso(q){
  if(q==='tristan'){
    const P={};for(const x of profilsTri(null,false)){const p=P[x.poste]=P[x.poste]||[0,0];p[0]++;p[1]+=x.verdict==='excellent'}
    const L=Object.entries(P).sort((a,b)=>b[1][1]-a[1][1]||b[1][0]-a[1][0]),tard=[...new Set(aTrier(true).map(c=>c.poste_id))].filter(i=>!P[i]);
    return `<h3>${L.length?'Choisis un poste, la pile s\'ouvre':'Rien à trier'}</h3>${L.map(([i,[n,x]])=>`<a class="lg" href="#sourcing/${i}"><span><b>${esc(nomP(i))}</b><small>${plur(n,'profil')}${x?` · ${plur(x,'excellent')}`:''}</small></span><span class="go">Trier</span></a>`).join('')}${tard.map(i=>`<a class="lg" href="#sourcing/${i}t"><span><b>${esc(nomP(i))}</b><small>Mis de côté pour plus tard</small></span><span class="go">Revoir</span></a>`).join('')}`;
  }
  if(q==='apolline'){
    const M=msgsA(),pr=M.filter(m=>m.statut==='pret'),va=M.filter(m=>['valide','en_envoi'].includes(m.statut)),co=M.filter(m=>m.statut==='cours').length,so=M.filter(m=>['erreur','doute'].includes(m.statut));
    const pM=pileM('m'),pR=pileM('r'),vus=l=>{const n=l.filter(x=>etatT(x)==='vu').length;return n?` · ${n} déjà vu${n>1?'s':''}`:''},tri=pretsA().filter(x=>etatT(x)==='trie'),bl=pr.filter(m=>m.bloque);
    const entree=(h,l,t,s)=>`<a class="entree" href="#messages/${h}"><b>${l.length}</b><span>${t}<small>${s}${vus(l)}</small></span><i aria-hidden="true">›</i></a>`;
    return `${pM.length?entree('m',pM,plurT(pM.length,'Message à relire','Messages à relire'),'Rien ne part sans ton bouton'):''}
      ${pR.length?entree('r',pR,plurT(pR.length,'Personne à recontacter','Personnes à recontacter'),'Déjà dans ton outil'):''}
      ${!pM.length&&!pR.length?'<h3>Tout est trié, bravo</h3>':''}
      ${co?`<p class="petit">J'écris ${plur(co,'message')} en ce moment.</p>`:''}${so.length?`<p class="petit">${plur(so.length,'message')} à revoir sur le Mac.</p>`:''}${bl.length?`<p class="petit">${plur(bl.length,'message')} en attente : le client doit d'abord recevoir la liste.</p>`:''}
      ${va.length?`<details><summary>Validés, ils partent tout seuls (${va.length})</summary>${va.map(m=>ligneE(`data-msg="${esc(m.cle)}"`,m.nom,m.statut==='en_envoi'?'En train de partir':'Part '+(m.depart||'au prochain créneau'),'Voir')).join('')}</details>`:''}
      ${tri.length?`<details><summary>Triés sans envoi (${tri.length})</summary>${tri.map(m=>ligneE(`data-remet="${esc(m.cle)}"`,m.nom,nomP(m.poste),'Remettre')).join('')}</details>`:''}`;
  }
  if(q==='octave'){const L=cartesO(),c=EQ('octave').caches,re=restes().length,to=S.todos.filter(t=>!t.fait);return `<h3>${L.length?'Octave attend votre réponse':'Rien en attente'}</h3>${L.map(x=>ligneE(`data-oct="${x.id}"`,x.titre,x.sujet||'','Décider')).join('')}${c?`<p class="petit">${c>1?c+' sujets':'Un sujet'} à voir sur le Mac (mail Outlook ou WOM).</p>`:''}
    ${re?`<a class="entree" href="#restes"><b>${re}</b><span>${plurT(re,'Candidat sans suite notée','Candidats sans suite notée')}<small>Un coup de tri et c'est réglé</small></span><i aria-hidden="true">›</i></a>`:''}
    ${to.length?`<h3>Vos tâches</h3><div class="liste" id="todos">${to.map(ligneTodo).join('')}</div>`:''}`}
  if(q==='xavier'){
    const n=aRegler().length,{c}=choixSourcing(),faits=postesOuverts().filter(p=>p.statut==='Sourcing en cours'&&c[p.id]),pause=S.postes.filter(p=>p.statut==='En pause'),L=(EQ('xavier').postes||[]).filter(p=>OUVERTS.includes(poste(p.id)?.statut)&&(p.a_lire||p.lus)).sort((a,b)=>b.a_lire-a.a_lire);
    return `${n?`<a class="entree" href="#regler"><b>${n}</b><span>${plurT(n,'Poste à régler','Postes à régler')}<small>Pour ${quandS()} à 10h</small></span><i aria-hidden="true">›</i></a>`:`<h3>Tout est réglé pour ${quandS()}</h3>`}
      ${boutonRappel()}
      ${faits.length?`<details ${n?'':'open'}><summary>Tes choix pour ${quandS()} (${faits.length})</summary>${faits.map(p=>`<a class="lg" href="#regler/${p.id}"><span><b>${esc(titreP(p))}</b><small>${esc(clientCourt(p))}</small></span><span class="go">${esc(MOT_S[c[p.id]]||'')}</span></a>`).join('')}</details>`:''}
      ${pause.length?`<details><summary>Postes en pause (${pause.length})</summary>${pause.map(p=>`<div class="lg"><span><b>${esc(titreP(p))}</b><small>${esc(clientCourt(p))}</small></span><button class="lien" data-reprend="${p.id}">Reprendre</button></div>`).join('')}</details>`:''}
      ${L.length?`<details><summary>Ce que Tristan a déjà lu</summary>${L.map(p=>`<div class="lg"><span><b>${esc(nomP(p.id))}</b><small>${plur(p.lus,'parcours lu','parcours lus')} · ${p.gardes} gardés</small></span><span class="nb">${p.a_lire.toLocaleString('fr-FR')}<small>à lire</small></span></div>`).join('')}</details>`:''}`;
  }
  const L=(EQ('carla').postes||[]).filter(p=>p.entreprises).sort((a,b)=>b.entreprises-a.entreprises);
  const E=entreEux();
  return `${E.length?`<h3>Ce qu'ils se sont dit</h3>${E.slice(0,corpsPerso.eux?30:4).map(m=>`<button class="eux" data-parle="${m.q}" data-poste="${m.pid}">${visage(m.q)}<span><small>${PERSOS[m.q][0]} · ${esc(nomP(m.pid))}</small><span class="dit">${esc(m.texte)}</span></span></button>`).join('')}${E.length>4&&!corpsPerso.eux?`<button class="lien" id="touteux">Voir les ${E.length-4} autres</button>`:''}`:''}
    <details ${E.length?'':'open'}><summary>Ses cartes, poste par poste</summary>${L.map(p=>ligneE(`data-parle="carla" data-poste="${p.id}"`,nomP(p.id),p.cours?'Je suis dessus en ce moment':'Toucher pour m\'en parler',p.entreprises+' entreprises')).join('')||'<p class="vide">Rien pour l\'instant.</p>'}<p class="petit">La carte dessinée reste sur le Mac.</p></details>`;
}
function blocEquipe(choisi){
  const n=attendent();let q=PERSOS[choisi]?choisi:blocEquipe.q;
  if(!PERSOS[q])q=n.octave?'octave':n.xavier?'xavier':n.apolline?'apolline':'tristan';
  blocEquipe.q=q;
  const refus=S.refus||[];
  return `${refus.length?`<div class="refus" role="alert"><b>Pas passé sur le Mac</b>${refus.slice(0,3).map(r=>`<span>${esc(r)}</span>`).join('')}<button class="lien" id="vurefus">C'est vu</button></div>`:''}
  <section class="une" style="background:${PERSOS[q][1]}"><div class="tx"><span class="nm">${PERSOS[q][0]}</span><p>${esc(phrase(q,n[q]||0)).replace(/ ([?!])/g,'\u00a0$1')}</p><button class="btn sec" data-parle="${q}">Lui parler</button></div>${portrait(q)}</section>
  <div class="faces">${Object.keys(PERSOS).map(k=>`<button data-perso="${k}" aria-pressed="${k===q}" aria-label="${PERSOS[k][0]}${n[k]?', '+n[k]+' en attente':''}">${visage(k,n[k])}${PERSOS[k][0]}</button>`).join('')}</div>
  <div class="perso">${corpsPerso(q)}</div>`;
}
// Gestes refusés par le Mac : montrés une fois, jusqu'à « C'est vu »
function lireRefus(tout){const vu=+localStorage.floor_refus||0,hier=Date.now()-2*864e5,L=tout.filter(c=>c.type==='equipe'&&c.id>vu&&/^refusé/.test(c.resultat||'')&&new Date(c.cree)>hier);
  lireRefus.max=Math.max(0,...L.map(c=>c.id));return L.map(c=>`${PERSOS[c.valeur?.agent]?.[0]||''}${c.valeur?.nom?' · '+c.valeur.nom:''} : ${c.resultat.replace(/^refusé : /,'')}`)}

// ---------- relire, valider, répondre ----------
function ouvrirMsg(cle){
  const m=msgsA().find(x=>x.cle===cle);if(!m)return;
  const mode=m.relation?'message':'invitation',tete=`<div class="qui">${visage('apolline')}<div><h3>${esc(m.nom)}</h3><div class="petit">${esc([m.titre,m.entreprise].filter(Boolean).join(' · '))}<br>Pour : ${esc(nomP(m.poste))}</div></div></div>${boutonIn(m.lien)}`;
  if(m.statut!=='pret'||m.bloque)return feuille(`${tete}<div class="msg">${esc(m[mode]||'')}</div><p class="petit">${m.bloque?'Le client doit recevoir la liste avant toute approche.':m.statut==='en_envoi'?'En train de partir.':'Validé. Part '+esc(m.depart||'au prochain créneau')+'.'}</p><div class="actions">${m.statut==='valide'?'<button class="btn rouge" data-a="retirer">Retirer</button>':''}<button class="btn sec" data-ferme>Fermer</button></div>`),void(ouvrirMsg.m=m);
  ouvrirMsg.m=m;
  feuille(`${tete}${m.victoire?`<p class="cs-manque">Victoire lui a déjà envoyé une invitation le ${dateFr(m.victoire)}.</p>`:''}${m.alerte?`<p class="cs-manque">${esc(m.alerte)}</p>`:''}
    <label for="mt">${mode==='invitation'?'Note d\'invitation':'Message (déjà en relation)'}</label><textarea id="mt" rows="9">${esc(m[mode]||'')}</textarea>${mode==='invitation'?'<p class="petit" id="mc"></p>':''}
    ${mode==='invitation'?`<div class="actions"><button class="btn" data-a="valider" ${lienIn(m.lien)?'':'disabled'}>Valider et envoyer</button></div><p class="petit">${lienIn(m.lien)?'Partira '+esc(EQ('apolline').depart||'au prochain créneau')+', si ton Mac est allumé.':'Je n\'ai pas son LinkedIn : impossible d\'envoyer.'}</p>`
      :'<div class="actions"><button class="btn sec" data-a="copier">Copier le message</button><button class="btn" data-a="envoye">Je l\'ai envoyé</button></div>'}
    <div class="actions"><button class="btn sec" data-a="explique">Réécris-le</button><button class="btn sec" data-ferme>Plus tard</button></div>`);
  const c=()=>{const n=[...$('#mt').value.trim()].length,o=$('#mc');if(o){o.textContent=n+' caractères sur 300';o.style.color=n>300?'var(--bad)':'';const b=$('[data-a=valider]');b.disabled=n>300||!n||!lienIn(m.lien)}};$('#mt').oninput=c;c();
}
async function gesteMsg(a,b){
  const m=ouvrirMsg.m,v={agent:'apolline',cle:m.cle,poste:m.poste,slug:m.slug,nom:m.nom,mode:m.relation?'message':'invitation'},t=$('#mt')?.value.trim();
  if(a==='copier'){try{await navigator.clipboard.writeText(t);toast('Copié')}catch{$('#mt').select();toast('Sélectionné : touche « Copier »')}return}
  if(a==='explique')return feuille(`<form id="fex"><h3>Qu'est-ce que je change ?</h3><p class="petit">Message pour ${esc(m.nom)}. Je le réécris, rien ne part.</p><textarea id="ext" required placeholder="Plus court, parle du salaire…"></textarea><div class="actions"><button class="btn">Réécris</button><button type="button" class="btn sec" data-ferme>Fermer</button></div></form>`),void($('#fex').onsubmit=async e=>{e.preventDefault();const texte=$('#ext').value.trim();if(!texte)return;await envoyerG({...v,action:a,texte},'Apolline le réécrit')});
  b.disabled=true;
  await envoyerG({...v,action:a,texte:t,...(a==='retirer'?{defait:1}:{})},a==='valider'?`Validé pour ${m.nom}`:a==='retirer'?`Retiré, le message de ${m.nom} ne part pas`:'Noté');b.disabled=false;
}
async function envoyerG(v,mot){try{await geste(v);$('#feuille').close();toast(mot);afficher.garde=true;afficher()}catch{}}
function ouvrirSouv(cle){
  const x=reprA().find(y=>y.poste+':'+y.id===cle);if(!x)return;ouvrirSouv.x=x;
  feuille(`<div class="qui">${visage('apolline')}<div><h3>${esc(x.nom)}</h3><div class="petit">${esc([x.titre,x.entreprise,x.ville].filter(Boolean).join(' · '))}<br>Pour : ${esc(nomP(x.poste))}</div></div></div>${boutonIn(x.lien)}
    <p>${esc(x.pourquoi||'')}</p>${x.histoire?`<h4>Votre histoire</h4><p>${esc(x.histoire)}</p>`:''}${x.verifier?`<h4>À vérifier</h4><p>${esc(x.verifier)}</p>`:''}${x.ailleurs?`<p class="cs-manque">Déjà en cours sur ${esc(x.ailleurs)}.</p>`:''}
    <div class="actions"><button class="btn sec" data-s="non">Non</button><button class="btn" data-s="reprendre" ${x.ailleurs?'disabled':''}>Oui, écris-lui</button></div><p class="petit">Un oui prépare le message. Rien ne part sans toi.</p>`);
}
function ouvrirOct(id){
  const x=cartesO().find(y=>y.id==id);if(!x)return;ouvrirOct.x=x;const lien=/^https:\/\//.test(x.lien||'')?x.lien:'',prof=lienIn(x.detail);
  feuille(`<div class="qui">${visage('octave')}<div><h3>${esc(x.titre)}</h3><div class="petit">${esc(x.sujet||'')}</div></div></div>${prof?boutonIn(prof):''}${lien?`<a class="petit" href="${esc(lien)}" target="_blank" rel="noopener">Ouvrir la conversation ›</a>`:''}
    ${x.texte?`<p class="texte">${esc(x.texte)}</p>`:''}${x.detail&&!prof?`<div class="msg">${esc(x.detail)}</div>`:''}
    ${x.champ?`<label for="ot">${esc(x.champ)}</label><textarea id="ot" rows="6">${esc(x.brouillon||'')}</textarea>`:''}
    <div class="colonne">${x.boutons.map((b,i)=>`<button class="btn ${i?'sec':''}" data-o="${esc(b.valeur)}">${esc(b.label)}</button>`).join('')}<button class="btn sec" data-o="tard">Dans une heure</button></div>`);
}
// ---------- le micro : un message à toute l'équipe, celui qu'il faut le prend ----------
const Dictee=window.SpeechRecognition||window.webkitSpeechRecognition;
let ECOUTE=null;
function ouvrirMicro(){
  const garde=ouvrirMicro.brouillon||'';PARLE=null;
  feuille(`<h3>À toute l'équipe</h3><div class="ronde">${Object.keys(PERSOS).map(k=>visage(k)).join('')}</div><p class="petit" style="text-align:center">Dis ce que tu veux, celui qu'il faut le prend.</p>
    <div class="fil" id="filtous"></div>
    <form id="ftous"><textarea id="ptous" rows="3" required aria-label="Ton message à l'équipe" placeholder="Les profils de Lyon sont trop loin pour Grenoble…">${esc(garde)}</textarea><p class="petit" id="aide"></p>
      <div class="actions">${Dictee?'<button type="button" class="btn sec" id="dicter">Dicter</button>':''}<button class="btn">Envoyer</button></div></form><p style="text-align:center;margin:4px 0 0"><button class="lien" data-ferme>Fermer</button></p>`);
  $('#ptous').oninput=e=>ouvrirMicro.brouillon=e.target.value;
  $('#ftous').onsubmit=async e=>{e.preventDefault();const t=$('#ptous').value.trim(),b=e.target.querySelector('.btn:not(.sec)');if(!t||b.disabled)return;b.disabled=true;arreterEcoute();
    try{const ref=uid();await geste({agent:'tous',action:'tous',texte:t,ref});ouvrirMicro.brouillon='';if($('#ptous'))$('#ptous').value='';$('#toast').hidden=true;majTous()}catch{}b.disabled=false};
  majTous();suivre();
  if($('#dicter')&&localStorage.floor_dictee!=='non')ecouter();else aideClavier();
}
function aideClavier(){const a=$('#aide');if(a)a.textContent='Pour dicter, touche le micro de ton clavier.';$('#ptous')?.focus()}
function arreterEcoute(){const r=ECOUTE;ECOUTE=null;if(r)try{r.stop()}catch{}const b=$('#dicter');if(b){b.textContent='Dicter';b.classList.remove('ecoute')}}
function ecouter(){
  if(ECOUTE)return arreterEcoute();
  const z=$('#ptous'),avant=z.value.trim(),r=new Dictee();r.lang='fr-FR';r.interimResults=true;r.continuous=true;
  const rate=()=>{localStorage.floor_dictee='non';arreterEcoute();aideClavier();const a=$('#aide');if(a)a.textContent='Le micro de l\'appli est refusé sur ce téléphone. Celui de ton clavier marche quand même.'};
  r.onresult=e=>{if(ECOUTE!==r||!$('#ptous'))return;delete localStorage.floor_dictee;z.value=[avant,[...e.results].map(x=>x[0].transcript.trim()).join(' ')].filter(Boolean).join(' ');ouvrirMicro.brouillon=z.value};
  r.onerror=e=>{if(['no-speech','aborted'].includes(e.error))return;if(e.error==='network'){arreterEcoute();return aideClavier()}rate()};
  r.onend=()=>{if(ECOUTE===r)arreterEcoute()};
  try{r.start();ECOUTE=r;const b=$('#dicter');b.textContent='J\'écoute… stop';b.classList.add('ecoute');$('#aide').textContent=''}catch{rate()}
}
document.addEventListener('close',()=>arreterEcoute(),true);  // la feuille est déclarée après ce script
const reponseDe=v=>{const L=filDe(v.qui,v.poste),i=L.findLastIndex(m=>m.qui==='lou'&&m.texte.trim()===v.texte.trim());return i<0?null:L.slice(i+1).find(m=>m.qui!=='lou')};
function majTous(){
  const z=$('#filtous');if(!z)return;
  const F=S.kv.equipe?.tous||[],att=S.attente.filter(a=>a.type==='equipe'&&a.valeur.action==='tous'&&!F.some(m=>m.ref===a.valeur.ref));
  const vus=majTous.vus=majTous.vus||{};
  const h=F.slice(-4).map(m=>`<div class="moi">${esc(m.texte)}</div>${m.vers.map((v,i)=>{
      const rep=v.souci?null:reponseDe(v),qui=PERSOS[v.qui][0],sur=v.poste?' · '+esc(nomP(v.poste)):'';
      const corps=v.souci==='poste'?`C'est pour moi, mais sur quel poste ?<span class="choixp">${postesOuverts().filter(p=>p.statut==='Sourcing en cours'&&!p.masque).map(p=>`<button data-pour="${m.ref}|${i}|${p.id}">${esc(titreP(p))}</button>`).join('')}</span>`
        :v.souci==='occupé'?'<i>Je finis quelque chose et je le prends.</i>'
        :v.souci?`Je ne l'ai pas eu : ${esc(v.souci)}. <button class="lien" data-pour="${m.ref}|${i}|${v.poste||''}">Renvoyer</button>`
        :v.reponse?esc(v.reponse):v.qui==='octave'?'C\'est noté, Lou. Ma réponse est sur le Mac.':rep?.statut==='cours'||!rep?'<i>Je le prends, j\'y réfléchis…</i>':esc(rep.texte);
      return `<div class="prend">${visage(v.qui)}<div class="lui"><b>${qui}${sur}</b>${v.souci&&S.attente.some(a=>a.type==='equipe'&&a.valeur.action==='preciser'&&a.valeur.ref===m.ref&&a.valeur.i===i)?'<i>Transmis.</i>':corps}</div></div>`}).join('')}`).join('')
    +att.map(a=>`<div class="moi">${esc(a.valeur.texte)}</div><p class="petit">${Date.now()-(vus[a.valeur.ref]=vus[a.valeur.ref]||Date.parse(a.cree)||Date.now())>9e4?'Ton Mac a l\'air éteint ou en veille. Ils te répondront dès qu\'il se réveille.':'<i>Ils lisent ton message…</i>'}</p>`).join('');
  if(z.dataset.h===h)return;z.dataset.h=h;z.innerHTML=h;
  const d=[...z.querySelectorAll('.moi')].at(-1);if(d)z.scrollTop+=d.getBoundingClientRect().top-z.getBoundingClientRect().top-6;
}
async function pourPoste(d){
  const [ref,i,pid]=d.split('|'),v=(S.kv.equipe?.tous||[]).find(m=>m.ref===ref)?.vers[i];if(!v)return;
  try{await geste({agent:'tous',action:'preciser',ref,i:+i,poste:+pid||null});majTous();toast(`Transmis à ${PERSOS[v.qui][0]}`)}catch{}
}

// ---------- parler à l'équipe ----------
const parPoste=q=>['tristan','carla','xavier'].includes(q);
let PARLE=null;
const filDe=(q,p)=>q==='octave'?[]:parPoste(q)?(EQ(q).chat||{})[p]||[]:EQ(q).chat||[];
function parler(q,pid){
  const ps=(parPoste(q)?(EQ('carla').postes||[]).map(p=>p.id):[]).filter(i=>poste(i));
  pid=parPoste(q)?(ps.includes(+pid)?+pid:ps.includes(PARLE?.pid)?PARLE.pid:ps.find(i=>filDe(q,i).length)||ps[0]):null;
  const ancien=$('#parole')?.value||'';PARLE={q,pid};
  feuille(`<div class="qui">${visage(q)}<div><h3>${PERSOS[q][0]}</h3><div class="petit">${ROLES[q]}</div></div></div>
    ${parPoste(q)?`<label for="pposte">On parle de quel poste ?</label><select id="pposte">${ps.map(i=>`<option value="${i}" ${i===pid?'selected':''}>${esc(nomP(i))}</option>`).join('')}</select>`:''}
    <div class="fil" id="fil"></div>
    <form id="fparle"><textarea id="parole" rows="2" required aria-label="Ton message à ${PERSOS[q][0]}" placeholder="${q==='octave'?'Votre demande à Octave':'Dis-lui ce que tu veux'}">${esc(ancien)}</textarea><p class="petit">Pour dicter, touche le micro de ton clavier.${q==='octave'?' Octave lit WOM : sa réponse s\'affiche sur le Mac.':''}</p><div class="actions"><button class="btn" id="pgo">Envoyer</button><button type="button" class="btn sec" data-ferme>Fermer</button></div></form>`);
  $('#fparle').onsubmit=async e=>{e.preventDefault();const t=$('#parole').value.trim();if(!t)return;$('#pgo').disabled=true;
    try{await geste({agent:q,action:'chat',poste:pid,texte:t});$('#parole').value='';$('#toast').hidden=true}catch{}majFil()};
  majFil();suivre();
}
function majFil(){
  const z=$('#fil');if(!z||!PARLE)return;const {q,pid}=PARLE,L=filDe(q,pid),moi=S.attente.filter(a=>a.type==='equipe'&&a.valeur.action==='chat'&&a.valeur.agent===q&&(!parPoste(q)||a.valeur.poste==pid)&&!L.some(m=>m.qui==='lou'&&m.texte===a.valeur.texte));
  z.innerHTML=L.map(m=>m.qui==='lou'?`<div class="moi">${esc(m.texte)}</div>`:`<div class="lui"><b>${PERSOS[q][0]}</b>${m.statut==='cours'?'<i>réfléchit…</i>':esc(m.texte)}</div>`).join('')+moi.map(a=>`<div class="moi">${esc(a.valeur.texte)}</div>`).join('')+(moi.length?`<p class="petit">${q==='octave'?'Transmis. Sa réponse sera sur le Mac.':'Transmis. La réponse arrive ici en 2 ou 3 minutes si le Mac est allumé.'}</p>`:'');
  z.scrollTop=1e6;const b=$('#pgo');if(b)b.disabled=q!=='octave'&&(!!moi.length||L.some(m=>m.statut==='cours'));
}
// Conversation ouverte : on regarde toutes les 15 secondes si la réponse est arrivée
function suivre(){clearInterval(suivre.t);suivre.t=setInterval(async()=>{if(!($('#fil')||$('#filtous'))||!$('#feuille').open)return clearInterval(suivre.t);if(document.hidden)return;
  try{const [k]=await DB.ou('kv','cle','equipe','cle');if(k){const d=JSON.parse(k.valeur);S.kv.equipe=d;majFil();majTous()}}catch{}},5000)}

document.addEventListener('click',async e=>{
  const c=s=>e.target.closest(s);let b;
  if(c('[data-ferme]'))return $('#feuille').close();
  if(b=c('[data-perso]')){blocEquipe.q=b.dataset.perso;const h='#aujourdhui';if(location.hash&&location.hash!==h)history.replaceState(null,'',h);afficher.garde=true;return afficher()}
  if(b=c('[data-parle]'))return parler(b.dataset.parle,b.dataset.poste);
  if(b=c('[data-msg]'))return ouvrirMsg(b.dataset.msg);
  if(b=c('[data-a]'))return gesteMsg(b.dataset.a,b);
  if(b=c('[data-souv]'))return ouvrirSouv(b.dataset.souv);
  if(b=c('[data-s]')){const x=ouvrirSouv.x;return envoyerG({agent:'apolline',action:b.dataset.s,cle:'s:'+x.poste+':'+x.id,poste:x.poste,id:x.id,nom:x.nom},b.dataset.s==='non'?x.nom+' : non':'Apolline lui écrit, tu reliras avant l\'envoi')}
  if(b=c('[data-oct]'))return ouvrirOct(b.dataset.oct);
  if(b=c('[data-o]')){const x=ouvrirOct.x,v=b.dataset.o,t=$('#ot')?.value.trim()||'';if(v==='envoyer'&&!t)return toast('Le message est vide');
    return envoyerG({agent:'octave',action:'reponse',cle:'o:'+x.id,id:x.id,nom:x.titre,...(v==='tard'?{plus_tard:1}:{valeur:v,texte:t})},v==='envoyer'?'Octave l\'envoie':'C\'est noté, Lou')}
  if(c('#touteux')){corpsPerso.eux=true;afficher.garde=true;return afficher()}
  if(b=c('[data-m]'))return gesteM(b.dataset.m);
  if(b=c('[data-r]'))return gesteR(b.dataset.r);
  if(b=c('[data-x]'))return gesteX(b.dataset.x);
  if(b=c('[data-remet]')){delete TRI[b.dataset.remet];garderTri();afficher.garde=true;return afficher()}
  if(b=c('[data-reprend]')){if(await reglerSourcing(b.dataset.reprend,'reprendre')){afficher.garde=true;afficher()}return}
  if(c('#rappel'))return activerRappel();
  if(c('#mic'))return ouvrirMicro();
  if(c('#dicter'))return ecouter();
  if(b=c('[data-pour]')){b.disabled=true;return pourPoste(b.dataset.pour)}
  if(c('#vurefus')){localStorage.floor_refus=lireRefus.max;S.refus=[];afficher.garde=true;return afficher()}
});
document.addEventListener('change',e=>{if(e.target.id==='pposte')parler(PARLE.q,e.target.value)});
