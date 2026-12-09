// Floor sur téléphone : copie en ligne de l'outil Floor (lecture + notes, étapes, tâches).
// Les changements vont dans « changements » ; le Mac les rapatrie dans l'outil au rallumage.
const CONF={url:'https://lxuvxczelmbunodvvhhn.supabase.co',cle:'sb_publishable_XBGNRmxv1YJ33-bv1bA7Gg_ISE4lhJn'};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ETAPES=['À contacter','Contacté','RDV','Présenté','À voir','Recruté','Out'];
const SUIVIS=['','A répondu','À appeler','Brouillon prêt','Contacté','Relancé','À relancer','Sans réponse','Refuse','Invit LinkedIn','Invit Mail','Ne correspond pas au poste'];
const ETAPES_E=['À contacter','Contacté','Lead chaud','RDV programmé','Offre envoyée','Signé',"Pas pour l'instant"];
const OUVERTS=['Sourcing en cours','En pause'];
const A_TRAITER=['A répondu','À appeler','Brouillon prêt'];
const coulEtape=e=>({'Présenté':'ok','RDV':'ok','Recruté':'ok','Contacté':'','À contacter':'gris','Out':'bad','Signé':'ok','Lead chaud':'warn','Offre envoyée':'warn','RDV programmé':'ok'}[e]??'gris');
const coulStatut=s=>({'Entretien':'ok','2e entretien':'ok','Décision':'bad','Placé':'ok','Présenté':'','Entretien à caler':'warn','Arrêté':'gris'}[s]??'');
const tag=(t,c)=>t?`<span class="tag ${c||''}">${esc(t)}</span>`:'';
const local=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString()};
const auj=()=>local().slice(0,10);
const dateFr=d=>{if(!d)return'';const x=new Date(String(d).length<=10?d+'T12:00':d);return isNaN(x)?String(d):x.toLocaleDateString('fr-FR',{day:'numeric',month:'short',year:x.getFullYear()!==new Date().getFullYear()?'numeric':undefined})};
const nomC=c=>[c.prenom,c.nom].filter(Boolean).join(' ')||'Sans nom';

// ---------- accès aux données (remplaçable par un faux pour les essais) ----------
const sb=window.FAUX_DB?null:supabase.createClient(CONF.url,CONF.cle,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const DB=window.FAUX_DB||{
  async session(){const {data:{session}}=await sb.auth.getSession();return session?.user||null},
  async entrer(email,mdp){const {error}=await sb.auth.signInWithPassword({email,password:mdp});return error?.message},
  async creer(email,mdp){const {data,error}=await sb.auth.signUp({email,password:mdp,options:{emailRedirectTo:location.href.split('#')[0]}});return error?error.message:(data.session?null:'verifier')},
  async sortir(){await sb.auth.signOut()},
  async tout(t,ordre){let q=sb.from(t).select('*');if(ordre)q=q.order(ordre,{ascending:false});const {data,error}=await q.limit(5000);if(error)throw error;return data},
  async ou(t,col,val,ordre){const {data,error}=await sb.from(t).select('*').eq(col,val).order(ordre||'id',{ascending:false});if(error)throw error;return data},
  async maj(t,id,champs){const {error}=await sb.from(t).update(champs).eq('id',id);if(error)throw error},
  async ajout(t,ligne){const {error}=await sb.from(t).insert(ligne);if(error)throw error},
};

let S={postes:[],candidats:[],entreprises:[],contacts:[],todos:[],kv:{},attente:[]};
async function charger(){
  const [postes,candidats,entreprises,contacts,todos,kv,attente]=await Promise.all([
    DB.tout('postes'),DB.tout('candidats','maj'),DB.tout('entreprises'),DB.tout('contacts'),DB.tout('todos'),DB.tout('kv'),
    DB.tout('changements','id').catch(()=>[])]);
  S={postes,candidats,entreprises,contacts,todos,attente:attente.filter(c=>!c.applique),kv:{}};
  for(const k of kv){try{S.kv[k.cle]=JSON.parse(k.valeur)}catch{S.kv[k.cle]={}}}
  const der=[...postes,...candidats].map(x=>x.synchro).filter(Boolean).sort().pop();
  $('#etat').textContent=der?'à jour '+new Date(der).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
}
const poste=id=>S.postes.find(p=>p.id==id);
const clientCourt=p=>{const r=(S.kv.prio?.reglages||{})[p.id]||{};return r.client||(p.client||'').split(',')[0].split('(')[0].trim()};
const lieuP=p=>((S.kv.prio?.reglages||{})[p.id]||{}).lieu||p.lieu;
const titreP=p=>((S.kv.prio?.reglages||{})[p.id]||{}).titre||p.titre;
const postesOuverts=()=>{const pr=S.kv.prio||{},masq=new Set(pr.masques||[]),ord=pr.ordre||[];
  return S.postes.filter(p=>OUVERTS.includes(p.statut)).sort((a,b)=>{const ia=ord.indexOf(String(a.id)),ib=ord.indexOf(String(b.id));return (ia<0?999:ia)-(ib<0?999:ib)||(a.ordre??999)-(b.ordre??999)})
    .map(p=>({...p,masque:masq.has(String(p.id))}))};

function toast(t){const e=$('#toast');e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,2600)}

// Enregistre un changement : journal pour le Mac + copie à jour pour l'affichage
async function changer(type,cible_id,valeur,local){
  try{
    await DB.ajout('changements',{type,cible_id,valeur});
    if(local)await local();
    S.attente.push({type,cible_id,valeur});
    toast('Enregistré · arrivera sur le Mac au rallumage');
  }catch(e){console.error(e);toast('Pas enregistré : vérifie le réseau et réessaie');throw e}
}

// ---------- pages ----------
const pages={
  async aujourdhui(){
    titre('Aujourd\'hui');
    const ex=S.kv.suivi?.extras||{},rdv=[],ouverts=postesOuverts();
    for(const p of ouverts)for(const c of (ex[p.id]?.candidats||[]))rdv.push({...c,p});
    const a=auj(),prochains=rdv.filter(c=>c.date&&c.date>=a&&!['Placé','Arrêté'].includes(c.statut)).sort((x,y)=>(x.date+x.heure).localeCompare(y.date+y.heure));
    const acaler=rdv.filter(c=>!['Placé','Arrêté','Présenté'].includes(c.statut)&&(!c.date||c.date<a));
    const traiter=S.candidats.filter(c=>A_TRAITER.includes(c.suivi));
    const todos=S.todos.filter(t=>!t.fait).sort((x,y)=>(x.rang??999)-(y.rang??999)||String(x.echeance||'9').localeCompare(String(y.echeance||'9')));
    const faits=S.todos.filter(t=>t.fait).sort((x,y)=>String(y.fait_le).localeCompare(String(x.fait_le))).slice(0,5);
    const jr=d=>{const x=new Date(d+'T12:00');return `<div class="j">${x.toLocaleDateString('fr-FR',{weekday:'short'})}<b>${x.getDate()}</b>${x.toLocaleDateString('fr-FR',{month:'short'})}</div>`};
    const lienCand=c=>{const f=S.candidats.find(x=>nomC(x).toLowerCase()===String(c.nom||'').toLowerCase());return f?`#c/${f.id}`:`#poste/${c.p.id}`};
    return `
    <h2>Prochains rendez-vous</h2>
    ${prochains.length?`<div class="liste">${prochains.map(c=>`<a class="ligne rdv" href="${lienCand(c)}">${jr(c.date)}<span class="t"><span class="n">${esc(c.nom)}</span><span class="s">${esc(clientCourt(c.p))} · ${esc(c.statut)}${c.heure?' · '+esc(c.heure):''}</span></span></a>`).join('')}</div>`:'<p class="vide">Aucun rendez-vous à venir.</p>'}
    ${acaler.length?`<h2>À caler</h2><div class="liste">${acaler.map(c=>`<a class="ligne" href="${lienCand(c)}"><span class="t"><span class="n">${esc(c.nom)}</span><span class="s">${esc(clientCourt(c.p))}${c.date?' · prévu le '+dateFr(c.date):''}</span></span>${tag(c.statut,coulStatut(c.statut))}</a>`).join('')}</div>`:''}
    <h2>Mes tâches</h2>
    <div class="liste" id="todos">
      ${todos.map(ligneTodo).join('')||''}
      <form class="ajout" id="ajtodo"><input id="ttexte" placeholder="Nouvelle tâche" aria-label="Nouvelle tâche" required><button class="btn">Ajouter</button></form>
    </div>
    ${faits.length?`<details><summary>Faites récemment</summary><div class="liste">${faits.map(ligneTodo).join('')}</div></details>`:''}
    <h2>Candidats à traiter</h2>
    ${traiter.length?`<div class="liste">${traiter.map(ligneCand).join('')}</div>`:'<p class="vide">Rien à traiter.</p>'}
    <p class="petit" style="text-align:center;margin-top:28px"><button class="lien" id="sortir">Se déconnecter</button></p>`;
  },
  async postes(){
    titre('Postes');
    const ps=postesOuverts().filter(p=>!p.masque),ex=S.kv.suivi?.extras||{};
    const autres=postesOuverts().filter(p=>p.masque);
    const carte=p=>{const cs=S.candidats.filter(c=>c.poste_id==p.id),n=e=>cs.filter(c=>c.etape===e).length;
      const chez=(ex[p.id]?.candidats||[]).filter(c=>!['Arrêté'].includes(c.statut)).length;
      return `<a class="carte" style="display:block;color:inherit" href="#poste/${p.id}"><div style="display:flex;gap:8px;align-items:center"><b style="flex:1">${esc(titreP(p))}</b>${p.statut==='En pause'?tag('En pause','gris'):''}</div>
      <div class="petit">${esc(clientCourt(p))}${lieuP(p)?' · '+esc(lieuP(p)):''}</div>
      ${ex[p.id]?.note?`<div class="petit" style="margin-top:4px">« ${esc(ex[p.id].note)} »</div>`:''}
      <div class="chiffres">${chez?tag(chez+' chez le client','ok'):''}${n('Présenté')?tag(n('Présenté')+' présenté(s)','ok'):''}${n('RDV')?tag(n('RDV')+' RDV','ok'):''}${n('Contacté')?tag(n('Contacté')+' contacté(s)'):''}${n('À contacter')?tag(n('À contacter')+' à contacter','gris'):''}</div></a>`};
    return ps.map(carte).join('')+(autres.length?`<details><summary>Autres postes ouverts (${autres.length})</summary>${autres.map(carte).join('')}</details>`:'')
      +`<details><summary>Postes fermés et pourvus</summary><div class="liste">${S.postes.filter(p=>!OUVERTS.includes(p.statut)).map(p=>`<a class="ligne" href="#poste/${p.id}"><span class="t"><span class="n">${esc(p.titre)}</span><span class="s">${esc(clientCourt(p))}</span></span>${tag(p.statut,'gris')}</a>`).join('')}</div></details>`;
  },
  async poste(id){
    const p=poste(id);if(!p)return'<p class="vide">Poste introuvable.</p>';
    titre(titreP(p),true);
    const cs=S.candidats.filter(c=>c.poste_id==p.id),ex=(S.kv.suivi?.extras||{})[p.id]||{};
    const groupes=['Présenté','RDV','Contacté','À contacter','À voir','Recruté','Out'].map(e=>[e,cs.filter(c=>c.etape===e)]).filter(([,l])=>l.length);
    return `<div class="carte"><b>${esc(p.titre)}</b><div class="petit">${esc(p.client)}</div>
      <div class="chiffres">${tag(p.statut,OUVERTS.includes(p.statut)?'':'gris')}${p.salaire?tag(p.salaire,'gris'):''}${p.lieu?tag(p.lieu,'gris'):''}${p.ouvert_le?tag('ouvert le '+dateFr(p.ouvert_le),'gris'):''}</div>
      ${ex.note?`<p class="texte" style="margin:8px 0 0">« ${esc(ex.note)} »</p>`:''}</div>
      ${(ex.candidats||[]).length?`<h2>Chez le client</h2><div class="liste">${ex.candidats.map(c=>`<div class="ligne"><span class="t"><span class="n">${esc(c.nom)}</span><span class="s">${c.date?dateFr(c.date):''}${c.heure?' · '+esc(c.heure):''}${c.etape?' · '+esc(c.etape):''}</span></span>${tag(c.statut,coulStatut(c.statut))}</div>`).join('')}</div>`:''}
      ${groupes.map(([e,l])=>`<h2>${esc(e)} · ${l.length}</h2><div class="liste">${l.map(ligneCand).join('')}</div>`).join('')||'<p class="vide">Aucun candidat en cours en ligne pour ce poste.</p>'}
      ${p.brief?`<details><summary>Brief du poste</summary><div class="carte texte">${esc(p.brief)}</div></details>`:''}`;
  },
  async candidats(){
    titre('Candidats');
    const f=pages.candidats.f||'tous',q=(pages.candidats.q||'');
    const filtres=[['tous','Tous'],['traiter','À traiter'],['RDV','RDV'],['Présenté','Présentés'],['Contacté','Contactés']];
    return `<input class="recherche" id="rech" type="search" placeholder="Chercher un nom, une entreprise…" value="${esc(q)}" aria-label="Chercher">
    <div class="filtres">${filtres.map(([k,l])=>`<button data-f="${k}" class="${f===k?'on':''}">${l}</button>`).join('')}</div>
    <div class="liste" id="lcand"></div><p class="petit" id="ncand"></p>`;
  },
  async c(id){
    const c=S.candidats.find(x=>x.id==id);if(!c)return'<p class="vide">Fiche absente de la copie en ligne (pas « chaude »).</p>';
    titre(nomC(c),true);
    const notes=await DB.ou('activites','candidat_id',c.id,'date').catch(()=>[]);
    const p=poste(c.poste_id),tel=(c.telephone||'').replace(/[^\d+]/g,'');
    return `${c.origine_wom?'<div class="wom">Fiche venue de WOM : en ligne, seulement le nom. Le reste est sur le Mac.</div>':''}
    <div class="carte"><b style="font-size:18px">${esc(nomC(c))}</b>
      ${c.titre||c.entreprise?`<div>${esc(c.titre||'')}${c.entreprise?' · '+esc(c.entreprise):''}</div>`:''}
      ${c.ville?`<div class="petit">${esc(c.ville)}</div>`:''}
      <div class="chiffres">${tag(c.etape,coulEtape(c.etape))}${c.suivi?tag(c.suivi,A_TRAITER.includes(c.suivi)?'warn':'gris'):''}${c.verdict?tag(c.verdict,'gris'):''}</div>
      <div class="actions">${tel?`<a class="btn" href="tel:${esc(tel)}">Appeler</a>`:''}${c.email?`<a class="btn sec" href="mailto:${esc(c.email)}">E-mail</a>`:''}${c.linkedin?`<a class="btn sec" href="${esc(c.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>`:''}</div></div>
    <div class="liste">
      <div class="champ"><label>Poste</label><span class="v">${p?`<a href="#poste/${p.id}">${esc(titreP(p))} · ${esc(clientCourt(p))}</a>`:'—'}</span></div>
      <div class="champ"><label for="cetape">Étape</label><select id="cetape">${ETAPES.concat(ETAPES.includes(c.etape)||!c.etape?[]:[c.etape]).map(e=>`<option ${e===c.etape?'selected':''}>${esc(e)}</option>`).join('')}${c.etape?'':'<option selected value="">—</option>'}</select></div>
      <div class="champ"><label for="csuivi">Suivi</label><select id="csuivi">${SUIVIS.concat(SUIVIS.includes(c.suivi||'')?[]:[c.suivi]).map(e=>`<option value="${esc(e)}" ${e===(c.suivi||'')?'selected':''}>${esc(e||'—')}</option>`).join('')}</select></div>
      ${c.telephone?`<div class="champ"><label>Téléphone</label><span class="v">${esc(c.telephone)}</span></div>`:''}
      ${c.email?`<div class="champ"><label>E-mail</label><span class="v">${esc(c.email)}</span></div>`:''}
      ${c.pretentions?`<div class="champ"><label>Prétentions</label><span class="v">${esc(c.pretentions)}</span></div>`:''}
      ${c.dispo?`<div class="champ"><label>Dispo</label><span class="v">${esc(c.dispo)}</span></div>`:''}
    </div>
    ${c.note?`<details><summary>Avis du sourcing</summary><div class="carte texte">${esc(c.note)}</div></details>`:''}
    ${c.entretien?`<details><summary>Notes d'entretien</summary><div class="carte texte">${esc(c.entretien)}</div></details>`:''}
    <h2>Ajouter une note</h2>
    <form id="ajnote" data-cand="${c.id}"><textarea id="ntexte" placeholder="Appel, retour, prochaine étape…" required></textarea><div class="actions"><button class="btn">Enregistrer la note</button></div></form>
    <h2>Historique</h2>${blocNotes(notes)}`;
  },
  async clients(){
    titre('Clients');
    const ordre=['Lead chaud','RDV programmé','Offre envoyée','Signé'];
    return ordre.map(e=>[e,S.entreprises.filter(x=>x.etape===e)]).filter(([,l])=>l.length).map(([e,l])=>`<h2>${esc(e)} · ${l.length}</h2><div class="liste">${l.sort((a,b)=>String(a.nom).localeCompare(b.nom)).map(x=>`<a class="ligne" href="#e/${x.id}"><span class="t"><span class="n">${esc(x.nom)}</span><span class="s">${esc([x.ville,x.relance?'relance '+dateFr(x.relance):''].filter(Boolean).join(' · '))||'&nbsp;'}</span></span><span class="fl">›</span></a>`).join('')}</div>`).join('')
      +(S.entreprises.some(x=>!ordre.includes(x.etape))?`<h2>Autres</h2><div class="liste">${S.entreprises.filter(x=>!ordre.includes(x.etape)).map(x=>`<a class="ligne" href="#e/${x.id}"><span class="t"><span class="n">${esc(x.nom)}</span></span>${tag(x.etape,'gris')}</a>`).join('')}</div>`:'');
  },
  async e(id){
    const x=S.entreprises.find(y=>y.id==id);if(!x)return'<p class="vide">Entreprise absente de la copie en ligne.</p>';
    titre(x.nom,true);
    const cts=S.contacts.filter(k=>k.entreprise_id==x.id),notes=await DB.ou('activites','entreprise_id',x.id,'date').catch(()=>[]);
    return `${x.origine_wom?'<div class="wom">Entreprise venue du CRM WOM : en ligne, seulement le nom. Le reste est sur le Mac.</div>':''}
    <div class="liste">
      <div class="champ"><label for="eetape">Étape</label><select id="eetape" data-ent="${x.id}">${ETAPES_E.concat(ETAPES_E.includes(x.etape)?[]:[x.etape]).map(e=>`<option ${e===x.etape?'selected':''}>${esc(e)}</option>`).join('')}</select></div>
      ${x.ville?`<div class="champ"><label>Ville</label><span class="v">${esc(x.ville)}</span></div>`:''}
      ${x.relance?`<div class="champ"><label>Relance</label><span class="v">${dateFr(x.relance)}</span></div>`:''}
    </div>
    ${x.info?`<details open><summary>Infos</summary><div class="carte texte">${esc(x.info)}</div></details>`:''}
    <h2>Contacts</h2>${cts.length?`<div class="liste">${cts.map(k=>{const t=(k.telephone||'').replace(/[^\d+]/g,'');return `<div class="ligne"><span class="t"><span class="n">${esc(k.nom)}</span><span class="s">${esc(k.role||'')}</span></span>${t?`<a class="tag" href="tel:${esc(t)}">Appeler</a>`:''}${k.email?`<a class="tag" href="mailto:${esc(k.email)}">E-mail</a>`:''}</div>`}).join('')}</div>`:'<p class="vide">Aucun contact en ligne.</p>'}
    <h2>Ajouter une note</h2>
    <form id="ajnote" data-ent="${x.id}"><textarea id="ntexte" placeholder="Appel, rendez-vous, relance…" required></textarea><div class="actions"><button class="btn">Enregistrer la note</button></div></form>
    <h2>Historique</h2>${blocNotes(notes)}`;
  },
};
function ligneCand(c){const p=poste(c.poste_id);return `<a class="ligne" href="#c/${c.id}"><span class="t"><span class="n">${esc(nomC(c))}</span><span class="s">${esc([c.titre,p?clientCourt(p):''].filter(Boolean).join(' · '))||'&nbsp;'}</span></span>${A_TRAITER.includes(c.suivi)?tag(c.suivi,'warn'):tag(c.etape,coulEtape(c.etape))}</a>`}
function ligneTodo(t){const p=t.poste_id?poste(t.poste_id):null;return `<label class="todo ${t.fait?'fait':''}"><input type="checkbox" data-todo="${t.id}" ${t.fait?'checked':''}><span class="t">${esc(t.texte)}${t.echeance||p?`<span class="s"><br>${[t.echeance?dateFr(t.echeance):'',p?clientCourt(p):''].filter(Boolean).join(' · ')}</span>`:''}</span></label>`}
function blocNotes(notes){notes=[...notes].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||b.id-a.id);
  if(!notes.length)return'<p class="vide">Pas de note en ligne.</p>';
  const montre=n=>`<div class="note ${n.id<0?'attente':''}"><div class="d">${dateFr(n.date)}${n.type?' · '+esc(n.type):''}</div><div class="x">${esc(n.texte)}</div></div>`;
  return `<div class="liste">${notes.slice(0,15).map(montre).join('')}</div>${notes.length>15?`<details><summary>${notes.length-15} notes plus anciennes</summary><div class="liste">${notes.slice(15).map(montre).join('')}</div></details>`:''}`}
function titre(t,retour){$('#titre').textContent=t;$('#retour').hidden=!retour}

function remplirListeCand(){
  const f=pages.candidats.f||'tous',q=(pages.candidats.q||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  let l=S.candidats.filter(c=>f==='tous'||(f==='traiter'?A_TRAITER.includes(c.suivi):c.etape===f));
  if(q)l=l.filter(c=>norm([c.prenom,c.nom,c.titre,c.entreprise,c.ville,poste(c.poste_id)?.client].join(' ')).includes(q));
  $('#lcand').innerHTML=l.slice(0,200).map(ligneCand).join('')||'<p class="vide" style="padding:12px">Personne.</p>';
  $('#ncand').textContent=l.length+' candidat(s)'+(l.length>200?' · 200 affichés, affine la recherche':'');
}

// ---------- navigation ----------
async function afficher(){
  const h=(location.hash||'#aujourdhui').slice(1),[nom,id]=h.split('/');
  const f=pages[nom]?nom:'aujourdhui';
  document.querySelectorAll('#bas a').forEach(a=>a.classList.toggle('on',a.dataset.p===({poste:'postes',c:'candidats',e:'clients'}[f]||f)));
  try{$('#vue').innerHTML=await pages[f](id)}catch(e){console.error(e);$('#vue').innerHTML='<p class="vide">Impossible de charger. Vérifie le réseau.</p>'}
  if(f==='candidats')remplirListeCand();
  if(!afficher.garde)window.scrollTo(0,0);afficher.garde=false;
}
window.addEventListener('hashchange',afficher);
$('#retour').onclick=()=>history.length>1?history.back():(location.hash='#aujourdhui');

document.addEventListener('input',e=>{if(e.target.id==='rech'){pages.candidats.q=e.target.value;remplirListeCand()}});
document.addEventListener('click',async e=>{if(e.target.id==='sortir'){if(confirm('Se déconnecter de Floor sur cet appareil ?')){await DB.sortir();location.reload()}return}const b=e.target.closest('[data-f]');if(b){pages.candidats.f=b.dataset.f;document.querySelectorAll('[data-f]').forEach(x=>x.classList.toggle('on',x===b));remplirListeCand()}});
document.addEventListener('change',async e=>{
  const t=e.target;
  if(t.id==='cetape'||t.id==='csuivi'){
    const id=+location.hash.split('/')[1],c=S.candidats.find(x=>x.id===id),champ=t.id==='cetape'?'etape':'suivi',v=t.value;
    try{await changer(champ,id,{[champ]:v,avant:c[champ]??null},async()=>{await DB.maj('candidats',id,{[champ]:v});c[champ]=v})}catch{t.value=c[champ]??''}
  }
  if(t.id==='eetape'){
    const id=+t.dataset.ent,x=S.entreprises.find(y=>y.id===id),v=t.value;
    try{await changer('entreprise_etape',id,{etape:v,avant:x.etape},async()=>{await DB.maj('entreprises',id,{etape:v});x.etape=v})}catch{t.value=x.etape}
  }
  if(t.dataset.todo){
    const id=+t.dataset.todo,x=S.todos.find(y=>y.id===id),fait=t.checked?1:0,le=fait?auj():null;
    try{await changer('todo_fait',id,{fait,fait_le:le},async()=>{await DB.maj('todos',id,{fait,fait_le:le});x.fait=fait;x.fait_le=le});t.closest('.todo').classList.toggle('fait',!!fait)}catch{t.checked=!t.checked}
  }
});
document.addEventListener('submit',async e=>{
  const f=e.target;if(f.id==='porte')return;
  e.preventDefault();const bouton=f.querySelector('button');bouton.disabled=true;
  try{
    if(f.id==='ajnote'){
      const texte=$('#ntexte').value.trim();if(!texte)return;
      const tmp=-Date.now(),ligne={id:tmp,candidat_id:f.dataset.cand?+f.dataset.cand:null,entreprise_id:f.dataset.ent?+f.dataset.ent:null,type:'Note',date:local().slice(0,16).replace('T',' '),texte,origine:'Téléphone'};
      await changer('note',ligne.candidat_id||ligne.entreprise_id,{tmp_id:tmp,candidat_id:ligne.candidat_id,entreprise_id:ligne.entreprise_id,texte,date:ligne.date},()=>DB.ajout('activites',ligne));
      afficher.garde=true;await afficher();
    }
    if(f.id==='ajtodo'){
      const texte=$('#ttexte').value.trim();if(!texte)return;
      const tmp=-Date.now(),ligne={id:tmp,texte,fait:0,cree:local().slice(0,19).replace('T',' ')};
      await changer('todo_ajout',null,{tmp_id:tmp,texte},async()=>{await DB.ajout('todos',ligne);S.todos.push(ligne)});
      afficher.garde=true;await afficher();
    }
  }catch{}finally{bouton.disabled=false}
});

// ---------- connexion ----------
let creation=false;
$('#pcreer').onclick=()=>{creation=!creation;$('#pbtn').textContent=creation?'Créer mon accès':'Entrer';$('#pcreer').textContent=creation?'J\'ai déjà un accès':'Première fois ? Créer mon accès';$('#pmdp').autocomplete=creation?'new-password':'current-password';$('#perr').textContent=''};
$('#porte').onsubmit=async e=>{
  e.preventDefault();$('#perr').textContent='';$('#pbtn').disabled=true;
  const email=$('#pmail').value.trim(),mdp=$('#pmdp').value;
  const err=creation?await DB.creer(email,mdp):await DB.entrer(email,mdp);
  $('#pbtn').disabled=false;
  if(err==='verifier'){$('#perr').style.color='var(--ok)';$('#perr').textContent='C\'est presque fini : ouvre l\'e-mail reçu et clique sur le lien, puis reviens ici pour entrer.';creation=false;$('#pcreer').click();$('#pcreer').click();return}
  if(err){$('#perr').textContent=/Invalid login/i.test(err)?'E-mail ou mot de passe incorrect.':/not confirmed/i.test(err)?'Clique d\'abord sur le lien reçu par e-mail.':/Inscriptions|Database error/i.test(err)?'Cette adresse n\'a pas accès.':err;return}
  demarrer();
};
async function demarrer(){
  const moi=await DB.session();
  if(!moi){$('#porte').hidden=false;$('#bas').hidden=true;$('#haut').hidden=true;return}
  $('#porte').hidden=true;$('#bas').hidden=false;$('#haut').hidden=false;
  $('#vue').innerHTML='<p class="vide">Chargement…</p>';
  try{await charger()}catch(e){console.error(e);$('#vue').innerHTML='<p class="vide">Impossible de charger les données. Vérifie le réseau.</p>';return}
  afficher();
}
// Recharge les données quand on revient sur l'appli (après plus d'une minute)
let quitte=0;document.addEventListener('visibilitychange',async()=>{if(document.hidden){quitte=Date.now();return}if(quitte&&Date.now()-quitte>60000&&!$('#bas').hidden){try{await charger();afficher.garde=true;afficher()}catch{}}});
if(sb)sb.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT')location.reload()});
demarrer();
