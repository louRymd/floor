// L'équipe de Lou sur le téléphone : Octave, Apolline, Tristan, Xavier, Carla (16/12/2026).
// Lit le réglage « equipe » envoyé par le Mac ; chaque geste part dans « changements » (type « equipe »).
// Un envoi (invitation, réponse) ne part que sur un bouton, jamais en glissant.
const PERSOS={octave:['Octave','#2a2f36'],apolline:['Apolline','#8a6a3c'],tristan:['Tristan','#2f5d62'],xavier:['Xavier','#24365a'],carla:['Carla','#4a5f3c']};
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

// ---------- Tristan : la pile ----------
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
    <header style="background:${PERSOS.tristan[1]}"><p><b>Tristan</b>${esc(motTristan(x))}</p>${portrait('tristan')}</header>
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
  const p=poste(pid);titre(p?(tard?'Plus tard · ':'')+titreP(p):'Tristan',true);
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
function glisserCarte(k){
  let x0=0,y0=0,dx=0,actif=false,vertical=false,pris=false;
  k.addEventListener('pointerdown',e=>{if(e.target.closest('a'))return;actif=true;vertical=pris=false;x0=e.clientX;y0=e.clientY;dx=0;k.style.transition='none'});
  k.addEventListener('pointermove',e=>{if(!actif||vertical)return;const nx=e.clientX-x0,dy=e.clientY-y0;
    if(!pris){if(Math.abs(dy)>8&&Math.abs(dy)>Math.abs(nx)){vertical=true;return}if(Math.abs(nx)<10)return;pris=true;try{k.setPointerCapture(e.pointerId)}catch{}}
    dx=nx;k.style.transform=`translateX(${dx}px) rotate(${dx/20}deg)`;
    k.querySelector('.oui-t').style.opacity=Math.max(0,Math.min(1,dx/90));k.querySelector('.non-t').style.opacity=Math.max(0,Math.min(1,-dx/90))});
  const retour=()=>{k.style.transition='transform .25s';k.style.transform='';k.querySelectorAll('.tampon').forEach(t=>t.style.opacity=0)};
  k.addEventListener('pointerup',()=>{if(!actif)return;actif=false;if(!pris||Math.abs(dx)<100)return retour();decider(dx>0?'oui':'non')});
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
  feuille(`<form id="fpq"><h3>Pourquoi non à ${esc(x.nom)} ?</h3><p class="petit">Tristan s'en sert pour son prochain tri.</p><textarea id="pqt" required placeholder="Trop loin, pas assez de management…"></textarea><div class="actions"><button class="btn">Lui dire</button><button type="button" class="btn sec" data-ferme>Fermer</button></div></form>`);
  $('#fpq').onsubmit=async e=>{e.preventDefault();const raison=$('#pqt').value.trim();if(!raison)return;try{await geste({agent:'tristan',action:'avis',cle:x.cle,poste:x.poste,slug:x.slug,lou:'non',raison});$('#feuille').close();toast('Tristan a noté')}catch{}};
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pile]');if(!b||b.disabled)return;b.dataset.pile==='annuler'?annulerPile():decider(b.dataset.pile)});

// ---------- l'accueil : l'équipe ----------
function feuille(h){const f=$('#feuille');f.onclick=null;f.innerHTML=h;if(!f.open)f.showModal();f.scrollTop=0}
const msgsA=()=>(EQ('apolline').messages||[]).map(m=>({...m,cle:'a:'+m.poste+':'+m.slug})).filter(m=>{const d=dejaFait(m.cle);if(d?.action==='valider'){m.statut='valide';m.invitation=d.texte;m.depart=m.depart||EQ('apolline').depart}if(d?.action==='explique')m.statut='cours';return d?.action!=='envoye'});
const pretsA=()=>msgsA().filter(m=>m.statut==='pret'&&!m.bloque);
const reprA=()=>(EQ('apolline').reprendre||[]).filter(x=>!dejaFait('s:'+x.poste+':'+x.id)&&poste(x.poste)?.statut==='Sourcing en cours');
const cartesO=()=>{const n=local().slice(0,19);return (EQ('octave').cartes||[]).filter(x=>!dejaFait('o:'+x.id)&&(!x.rappel_le||x.rappel_le<=n))};
const attendent=()=>({octave:cartesO().length,apolline:pretsA().length+reprA().length,tristan:profilsTri(null,false).length});
function phrase(q,n){
  if(!S.kv.equipe)return q==='octave'?'J\'attends des nouvelles du Mac, Lou.':'J\'attends des nouvelles du Mac.';
  if(q==='octave'){const c=EQ('octave').caches;return n?(n>1?`${n} questions requièrent votre attention, Lou.`:'Une question requiert votre attention, Lou.'):c?(c>1?`${c} sujets vous attendent sur le Mac. Rien ici.`:'Un sujet vous attend sur le Mac. Rien ici.'):'Tout est en ordre de mon côté, Lou.'}
  if(q==='apolline'){const m=pretsA().length;return m?(m>1?`${m} messages prêts qui dorment. On les fait partir ?`:'Un message prêt qui dort. On le fait partir ?'):n?`${plur(n,'personne')} à rappeler. J'ai de quoi les convaincre.`:'Rien à valider. Donne-moi un oui et j\'écris.'}
  if(q==='tristan'){const x=profilsTri(null,false).filter(y=>y.verdict==='excellent').length;return n?`${n} à trier${x?`, dont ${x} excellent${x>1?'s':''}`:''}. J'ai recompté.`:'Pile vide. Zéro profil, j\'ai recompté.'}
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
    const M=msgsA(),pr=M.filter(m=>m.statut==='pret'),va=M.filter(m=>['valide','en_envoi'].includes(m.statut)),co=M.filter(m=>m.statut==='cours').length,so=M.filter(m=>['erreur','doute'].includes(m.statut)),R=reprA(),tout=corpsPerso.tout;
    return `${pr.length?`<h3>Messages à valider</h3>${pr.map(m=>ligneE(`data-msg="${esc(m.cle)}"`,m.nom,m.bloque?'Le client doit recevoir la liste avant toute approche':nomP(m.poste),m.bloque?'':'Relire')).join('')}`:''}
      ${co?`<p class="petit">J'écris ${plur(co,'message')} en ce moment.</p>`:''}
      ${va.length?`<h3>Validés, ils partent tout seuls</h3>${va.map(m=>ligneE(`data-msg="${esc(m.cle)}"`,m.nom,m.statut==='en_envoi'?'En train de partir':'Part '+(m.depart||'au prochain créneau'),'Voir')).join('')}`:''}
      ${so.length?`<p class="petit">${plur(so.length,'message')} à revoir sur le Mac.</p>`:''}
      ${R.length?`<h3>À reprendre, je les ai en tête</h3>${R.slice(0,tout?99:4).map(x=>ligneE(`data-souv="${x.poste}:${x.id}"`,x.nom,nomP(x.poste),'Voir')).join('')}${R.length>4&&!tout?`<button class="lien" id="toutrepr">Voir les ${R.length-4} autres</button>`:''}`:''}
      ${!M.length&&!R.length?'<h3>Rien en attente</h3>':''}`;
  }
  if(q==='octave'){const L=cartesO(),c=EQ('octave').caches;return `<h3>${L.length?'Octave attend votre réponse':'Rien en attente'}</h3>${L.map(x=>ligneE(`data-oct="${x.id}"`,x.titre,x.sujet||'','Décider')).join('')}${c?`<p class="petit">${c>1?c+' sujets':'Un sujet'} à voir sur le Mac (mail Outlook ou WOM).</p>`:''}`}
  if(q==='xavier'){const L=(EQ('xavier').postes||[]).filter(p=>p.a_lire||p.lus).sort((a,b)=>b.a_lire-a.a_lire);
    return carteSourcing(true)+(L.length?`<h3>Où j'en suis</h3>${L.map(p=>`<div class="lg"><span><b>${esc(nomP(p.id))}</b><small>${plur(p.lus,'parcours lu','parcours lus')} · ${p.gardes} gardés</small></span><span class="nb">${p.a_lire.toLocaleString('fr-FR')}<small>à lire</small></span></div>`).join('')}`:'')}
  const L=(EQ('carla').postes||[]).filter(p=>p.entreprises).sort((a,b)=>b.entreprises-a.entreprises);
  return `<h3>Mes cartes</h3>${L.map(p=>ligneE(`data-parle="carla" data-poste="${p.id}"`,nomP(p.id),p.cours?'Je suis dessus en ce moment':'Toucher pour m\'en parler',p.entreprises+' entreprises')).join('')||'<p class="vide">Rien pour l\'instant.</p>'}<p class="petit">La carte dessinée reste sur le Mac.</p>`;
}
function blocEquipe(choisi){
  const n=attendent();let q=PERSOS[choisi]?choisi:blocEquipe.q;
  if(!PERSOS[q])q=n.octave?'octave':pretsA().length?'apolline':'tristan';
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
// ---------- parler à l'équipe ----------
const parPoste=q=>['tristan','carla','xavier'].includes(q);
let PARLE=null;
const filDe=(q,p)=>q==='octave'?[]:parPoste(q)?(EQ(q).chat||{})[p]||[]:EQ(q).chat||[];
function parler(q,pid){
  const ps=(parPoste(q)?(EQ('carla').postes||[]).map(p=>p.id):[]).filter(i=>poste(i));
  pid=parPoste(q)?(ps.includes(+pid)?+pid:ps.includes(PARLE?.pid)?PARLE.pid:ps.find(i=>filDe(q,i).length)||ps[0]):null;
  const ancien=$('#parole')?.value||'';PARLE={q,pid};
  feuille(`<h3>À qui tu parles ?</h3><div class="faces">${Object.keys(PERSOS).map(k=>`<button data-parle="${k}" aria-pressed="${k===q}">${visage(k)}${PERSOS[k][0]}</button>`).join('')}</div>
    ${parPoste(q)?`<label for="pposte">Sur quel poste</label><select id="pposte">${ps.map(i=>`<option value="${i}" ${i===pid?'selected':''}>${esc(nomP(i))}</option>`).join('')}</select>`:''}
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
function suivre(){clearInterval(suivre.t);suivre.t=setInterval(async()=>{if(!$('#fil')||!$('#feuille').open)return clearInterval(suivre.t);if(document.hidden)return;
  try{const [k]=await DB.ou('kv','cle','equipe','cle');if(k){const d=JSON.parse(k.valeur);S.kv.equipe=d;majFil()}}catch{}},15000)}

document.addEventListener('click',async e=>{
  const c=s=>e.target.closest(s);let b;
  if(c('[data-ferme]'))return $('#feuille').close();
  if(b=c('[data-perso]')){blocEquipe.q=b.dataset.perso;const h='#aujourdhui';if(location.hash&&location.hash!==h)history.replaceState(null,'',h);afficher.garde=true;return afficher()}
  if(b=c('[data-parle]'))return parler(b.dataset.parle,b.dataset.poste);
  if(c('#mic'))return parler(blocEquipe.q||'octave');
  if(b=c('[data-msg]'))return ouvrirMsg(b.dataset.msg);
  if(b=c('[data-a]'))return gesteMsg(b.dataset.a,b);
  if(b=c('[data-souv]'))return ouvrirSouv(b.dataset.souv);
  if(b=c('[data-s]')){const x=ouvrirSouv.x;return envoyerG({agent:'apolline',action:b.dataset.s,cle:'s:'+x.poste+':'+x.id,poste:x.poste,id:x.id,nom:x.nom},b.dataset.s==='non'?x.nom+' : non':'Apolline lui écrit, tu reliras avant l\'envoi')}
  if(b=c('[data-oct]'))return ouvrirOct(b.dataset.oct);
  if(b=c('[data-o]')){const x=ouvrirOct.x,v=b.dataset.o,t=$('#ot')?.value.trim()||'';if(v==='envoyer'&&!t)return toast('Le message est vide');
    return envoyerG({agent:'octave',action:'reponse',cle:'o:'+x.id,id:x.id,nom:x.titre,...(v==='tard'?{plus_tard:1}:{valeur:v,texte:t})},v==='envoyer'?'Octave l\'envoie':'C\'est noté, Lou')}
  if(c('#toutrepr')){corpsPerso.tout=true;afficher.garde=true;return afficher()}
  if(c('#vurefus')){localStorage.floor_refus=lireRefus.max;S.refus=[];afficher.garde=true;return afficher()}
});
document.addEventListener('change',e=>{if(e.target.id==='pposte')parler(PARLE.q,e.target.value)});
