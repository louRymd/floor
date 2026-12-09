// Floor sur téléphone : copie en ligne de l'outil Floor (lecture + notes, étapes, tâches).
// Les changements vont dans « changements » ; le Mac les rapatrie dans l'outil au rallumage.
const CONF={url:'https://lxuvxczelmbunodvvhhn.supabase.co',cle:'sb_publishable_XBGNRmxv1YJ33-bv1bA7Gg_ISE4lhJn'};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ETAPES=['À contacter','Contacté','RDV','Présenté','À voir','Recruté','Out'];
const SUIVIS=['','A répondu','À appeler','Brouillon prêt','Contacté','Relancé','À relancer','Sans réponse','Refuse','Invit LinkedIn','Invit Mail','Ne correspond pas au poste'];
const ETAPES_E=['À contacter','Contacté','Lead chaud','RDV programmé','Offre envoyée','Signé',"Pas pour l'instant"];
const OUVERTS=['Sourcing en cours','En pause'];
const STATUTS=['Présenté','Entretien à caler','Entretien','2e entretien','Décision','Placé','Arrêté'];
const uid=()=>Math.random().toString(36).slice(2,9);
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
  async majKv(cle,valeur){const {error}=await sb.from('kv').update({valeur}).eq('cle',cle);if(error)throw error},
  async ajout(t,ligne){const {error}=await sb.from(t).insert(ligne);if(error)throw error},
};

let S={postes:[],candidats:[],entreprises:[],contacts:[],todos:[],kv:{},attente:[]};
async function charger(){
  const [postes,candidats,entreprises,contacts,todos,kv,attente,offres,sequences]=await Promise.all([
    DB.tout('postes'),DB.tout('candidats','maj'),DB.tout('entreprises'),DB.tout('contacts'),DB.tout('todos'),DB.tout('kv'),
    DB.tout('changements','id').catch(()=>[]),DB.tout('offres').catch(()=>[]),DB.tout('sequences').catch(()=>[])]);
  S={postes,candidats,entreprises,contacts,todos,offres,sequences,attente:attente.filter(c=>!c.applique),kv:{}};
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
    toast('Enregistré · arrive sur le Mac en 1 min (ou à son rallumage)');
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
    return `
    <h2>Prochains rendez-vous</h2>
    ${prochains.length?`<div class="liste">${prochains.map(c=>`<button class="ligne rdv" data-rdv="${c.p.id}|${esc(c.id)}">${jr(c.date)}<span class="t"><span class="n">${esc(c.nom)}</span><span class="s">${esc(clientCourt(c.p))} · ${esc(c.statut)}${c.heure?' · '+esc(c.heure):''}</span></span><span class="fl">›</span></button>`).join('')}</div>`:'<p class="vide">Aucun rendez-vous à venir.</p>'}
    ${acaler.length?`<h2>À caler</h2><div class="liste">${acaler.map(c=>`<button class="ligne" data-rdv="${c.p.id}|${esc(c.id)}"><span class="t"><span class="n">${esc(c.nom)}</span><span class="s">${esc(clientCourt(c.p))}${c.date?' · prévu le '+dateFr(c.date):''}</span></span>${tag(c.statut,coulStatut(c.statut))}</button>`).join('')}</div>`:''}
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
    const carte=p=>{const cs=S.candidats.filter(c=>c.poste_id==p.id&&c.base!=='tri'),n=e=>cs.filter(c=>c.etape===e).length;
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
    const cs=S.candidats.filter(c=>c.poste_id==p.id&&c.base!=='tri'),ex=(S.kv.suivi?.extras||{})[p.id]||{},atr=S.candidats.filter(c=>c.poste_id==p.id&&c.base==='tri'&&!c.en_attente).length;
    const groupes=['Présenté','RDV','Contacté','À contacter','À voir','Recruté','Out'].map(e=>[e,cs.filter(c=>c.etape===e)]).filter(([,l])=>l.length);
    return `<div class="carte"><b>${esc(p.titre)}</b><div class="petit">${esc(p.client)}</div>
      <div class="chiffres">${tag(p.statut,OUVERTS.includes(p.statut)?'':'gris')}${p.salaire?tag(p.salaire,'gris'):''}${p.lieu?tag(p.lieu,'gris'):''}${p.ouvert_le?tag('ouvert le '+dateFr(p.ouvert_le),'gris'):''}</div>
      ${ex.note?`<p class="texte" style="margin:8px 0 0">« ${esc(ex.note)} »</p>`:''}</div>
      ${OUVERTS.includes(p.statut)?`<h2>Chez le client</h2><div class="liste">${(ex.candidats||[]).map(c=>`<button class="ligne" data-rdv="${p.id}|${esc(c.id)}"><span class="t"><span class="n">${esc(c.nom)}</span><span class="s">${c.date?dateFr(c.date):''}${c.heure?' · '+esc(c.heure):''}${c.etape?' · '+esc(c.etape):''}</span></span>${tag(c.statut,coulStatut(c.statut))}</button>`).join('')}<button class="ligne" data-rdv="${p.id}|"><span class="t"><span class="n" style="color:var(--accent)">+ Ajouter un candidat chez le client</span></span></button></div>
      <div class="actions"><button class="btn sec" data-pnote="${p.id}">${ex.note?'Modifier':'Écrire'} la note du poste</button></div>`:''}
      ${atr?`<a class="carte" style="display:block" href="#sourcing/${p.id}">✚ ${atr} profil(s) à trier dans le Sourcing ›</a>`:''}
      ${groupes.map(([e,l])=>`<h2>${esc(e)} · ${l.length}</h2><div class="liste">${l.map(ligneCand).join('')}</div>`).join('')||'<p class="vide">Aucun candidat en cours en ligne pour ce poste.</p>'}
      ${p.brief?`<details><summary>Brief du poste</summary><div class="carte texte">${esc(p.brief)}</div></details>`:''}`;
  },
  async candidats(){
    titre('Candidats');
    const f=pages.candidats.f||'tous',q=(pages.candidats.q||'');
    const filtres=[['tous','Tous'],['traiter','À traiter'],['RDV','RDV'],['Présenté','Présentés'],['Contacté','Contactés'],['sourcing','Sourcing']];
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
      <div class="actions">${p&&OUVERTS.includes(p.statut)?`<button class="btn sec" data-cand="${c.id}">⚡ Actions rapides</button>`:''}${tel?`<a class="btn" href="tel:${esc(tel)}">Appeler</a>`:''}${c.email?`<a class="btn sec" href="mailto:${esc(c.email)}">E-mail</a>`:''}${c.linkedin?`<a class="btn sec" href="${esc(c.linkedin)}" target="_blank" rel="noopener">LinkedIn</a>`:''}</div></div>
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
  async clients(dedans){
    if(!dedans){location.replace('#commercial/clients');return''}
    const ordre=['Lead chaud','RDV programmé','Offre envoyée','Signé'];
    return ordre.map(e=>[e,S.entreprises.filter(x=>x.etape===e)]).filter(([,l])=>l.length).map(([e,l])=>`<h2>${esc(e)} · ${l.length}</h2><div class="liste">${l.sort((a,b)=>String(a.nom).localeCompare(b.nom)).map(x=>`<a class="ligne" href="#e/${x.id}"><span class="t"><span class="n">${esc(x.nom)}</span><span class="s">${esc([x.ville,x.relance?'relance '+dateFr(x.relance):''].filter(Boolean).join(' · '))||'&nbsp;'}</span></span><span class="fl">›</span></a>`).join('')}</div>`).join('')
      ;
  },
  async e(id){
    const x=S.entreprises.find(y=>y.id==id);if(!x)return'<p class="vide">Entreprise absente de la copie en ligne.</p>';
    titre(x.nom,true);
    const cts=S.contacts.filter(k=>k.entreprise_id==x.id),notes=await DB.ou('activites','entreprise_id',x.id,'date').catch(()=>[]);
    return `${x.origine_wom?'<div class="wom">Entreprise venue du CRM WOM : en ligne, seulement le nom. Le reste est sur le Mac.</div>':''}
    <div class="liste">
      <div class="champ"><label for="eetape">Étape</label><select id="eetape" data-ent="${x.id}">${ETAPES_E.concat(ETAPES_E.includes(x.etape)?[]:[x.etape]).map(e=>`<option ${e===x.etape?'selected':''}>${esc(e)}</option>`).join('')}</select></div>
      ${x.ville?`<div class="champ"><label>Ville</label><span class="v">${esc(x.ville)}</span></div>`:''}
      ${x.origine_wom?'':`<div class="champ"><label for="erelance">Relance</label><input id="erelance" type="date" data-ent="${x.id}" value="${esc(x.relance||'')}"></div>`}
    </div>
    ${x.info?`<details open><summary>Infos</summary><div class="carte texte">${esc(x.info)}</div></details>`:''}
    <h2>Contacts</h2>${cts.length?`<div class="liste">${cts.map(k=>{const t=(k.telephone||'').replace(/[^\d+]/g,'');return `<div class="ligne"><span class="t"><span class="n">${esc(k.nom)}</span><span class="s">${esc(k.role||'')}</span></span>${t?`<a class="tag" href="tel:${esc(t)}">Appeler</a>`:''}${k.email?`<a class="tag" href="mailto:${esc(k.email)}">E-mail</a>`:''}</div>`}).join('')}</div>`:'<p class="vide">Aucun contact en ligne.</p>'}
    <h2>Ajouter une note</h2>
    <form id="ajnote" data-ent="${x.id}"><textarea id="ntexte" placeholder="Appel, rendez-vous, relance…" required></textarea><div class="actions"><button class="btn">Enregistrer la note</button></div></form>
    <h2>Historique</h2>${blocNotes(notes)}`;
  },
};
// ---------- Ma semaine (« chez le client ») : modifiable depuis le téléphone ----------
const extras=pid=>{const k=S.kv.suivi||(S.kv.suivi={});k.extras=k.extras||{};return k.extras[pid]||(k.extras[pid]={candidats:[],note:''})};
async function majSemaine(valeur,local,garderOuvert){
  await changer('kv',null,valeur,async()=>{local();S.kv.suivi.maj=new Date().toISOString();S.kv.suivi.par='Lou (téléphone)';await DB.majKv('suivi',JSON.stringify(S.kv.suivi))});
  if(!garderOuvert){$('#feuille').close();afficher.garde=true;await afficher()}
}
function feuilleRdv(pid,cid,ficheConnue){
  const p=poste(pid),x=extras(pid),c=cid?x.candidats.find(y=>y.id===cid):null,v=c||{nom:ficheConnue?nomC(ficheConnue):'',statut:'Entretien',date:'',heure:'',etape:''};
  const fiche=ficheConnue||c&&S.candidats.find(y=>nomC(y).toLowerCase()===String(c.nom||'').toLowerCase()||(y.poste_id==pid&&String(c.nom||'').toLowerCase()===String(y.prenom||'').toLowerCase()));
  const f=$('#feuille');
  f.innerHTML=`<form method="dialog" id="frdv"><h3>${c?esc(c.nom):'Nouveau candidat'} <span class="petit">· ${esc(clientCourt(p))}</span></h3>
    <label>Nom<input id="rnom" value="${esc(v.nom)}" required></label>
    <label>Statut<select id="rstatut">${STATUTS.concat(STATUTS.includes(v.statut)?[]:[v.statut]).map(s=>`<option ${s===v.statut?'selected':''}>${esc(s)}</option>`).join('')}</select></label>
    <div class="deux"><label>Date<input id="rdate" type="date" value="${esc(v.date||'')}"></label><label>Heure<input id="rheure" value="${esc(v.heure||'')}" placeholder="10h30"></label></div>
    <label>Précision<input id="retape" value="${esc(v.etape||'')}" placeholder="avec le DG, en visio…"></label>
    <div class="actions"><button class="btn" id="rok" value="ok">Enregistrer</button><button class="btn sec" value="non" formnovalidate>Annuler</button></div>
    <div class="actions">${fiche?`<a class="btn sec" href="#c/${fiche.id}" id="rfiche">Voir sa fiche</a>`:''}${c?`<button class="btn rouge" value="retirer" formnovalidate>Retirer</button>`:''}</div></form>`;
  f.showModal();
  $('#rfiche')?.addEventListener('click',()=>f.close());
  $('#frdv').onsubmit=async e=>{
    const choix=e.submitter?.value;if(choix==='non'||!choix)return;
    e.preventDefault();
    if(choix==='retirer'){if(!confirm('Retirer '+c.nom+' de la liste chez le client ?'))return;
      return majSemaine({poste_id:+pid,cand_id:c.id,supprimer:true},()=>{x.candidats=x.candidats.filter(y=>y.id!==c.id)})}
    const n={id:c?.id||uid(),nom:$('#rnom').value.trim(),statut:$('#rstatut').value,date:$('#rdate').value,heure:$('#rheure').value.trim(),etape:$('#retape').value.trim()};
    if(!n.nom)return;
    if(n.statut==='Placé'&&!confirm('« Placé » passera le poste en Pourvu sur le Mac. On continue ?'))return;
    try{
      await majSemaine({poste_id:+pid,cand:n},()=>{const i=x.candidats.findIndex(y=>y.id===n.id);if(i<0)x.candidats.push(n);else x.candidats[i]=n});
      // lien tout seul : un candidat chez le client est au moins « Présenté » sur sa fiche
      if(fiche&&!['Arrêté'].includes(n.statut)&&(RANG[fiche.etape]??-1)<RANG['Présenté'])
        await changer('etape',fiche.id,{etape:'Présenté',avant:fiche.etape??null},async()=>{await DB.maj('candidats',fiche.id,{etape:'Présenté'});fiche.etape='Présenté'});
      afficher.garde=true;afficher();
    }catch{}
  };
}
// ---------- « Pour faire quoi ? » : un menu pour chaque candidat, où qu'il soit ----------
const RANG={'À contacter':0,'Contacté':1,'RDV':2,'À voir':3,'Présenté':4,'Recruté':6};
const memeNom=(a,b)=>{a=String(a||'').trim().toLowerCase();b=String(b||'').trim().toLowerCase();return !!a&&!!b&&a===b};
function relier(o){ // retrouve la fiche et la ligne « chez le client » d'une même personne
  let fiche=o.id?S.candidats.find(c=>c.id===o.id):null,pid=o.pid||fiche?.poste_id,sem=null;
  if(pid&&o.cid)sem=extras(pid).candidats.find(x=>x.id===o.cid);
  if(!fiche&&sem)fiche=S.candidats.find(c=>memeNom(nomC(c),sem.nom))||S.candidats.find(c=>c.poste_id==pid&&memeNom(c.prenom,sem.nom));
  if(fiche&&!sem&&fiche.poste_id)sem=extras(fiche.poste_id).candidats.find(x=>memeNom(x.nom,nomC(fiche))||memeNom(x.nom,fiche.prenom));
  return {fiche,sem,pid:pid||fiche?.poste_id};
}
let MENU=null;
function menuCand(o){
  const {fiche,sem,pid}=MENU=relier(o),p=pid?poste(pid):null,nom=fiche?nomC(fiche):sem?.nom,tel=(fiche?.telephone||'').replace(/[^\d+]/g,'');
  const chips=(liste,actu,act)=>`<div class="puces">${liste.map(v=>`<button class="${v===actu?'on':''}" data-act="${act}" data-v="${esc(v)}">${esc(v||'—')}</button>`).join('')}</div>`;
  const f=$('#feuille');
  f.innerHTML=`<h3>${esc(nom)}<span class="petit" style="display:block;font-weight:400">${esc([fiche?.titre,p?clientCourt(p):''].filter(Boolean).join(' · '))}</span></h3>
  <p class="petit" style="margin:-4px 0 10px">Pour faire quoi ?</p>
  <div class="menu">
    ${tel?`<a class="btn" href="tel:${esc(tel)}">📞 Appeler</a>`:''}
    ${fiche?.email?`<a class="btn sec" href="mailto:${esc(fiche.email)}">✉️ E-mail</a>`:''}
    ${p&&OUVERTS.includes(p.statut)?`<button class="btn sec" data-act="rdv">📅 ${sem?'Modifier l\'entretien':'Caler un entretien'}</button>`:''}
    <button class="btn sec" data-act="note">📝 Ajouter une note</button>
    ${fiche?`<a class="btn sec" href="#c/${fiche.id}" data-act="fermer">👤 Voir la fiche</a>`:''}
  </div>
  ${sem?`<h4>Chez le client${sem.date?' · '+dateFr(sem.date)+(sem.heure?' '+esc(sem.heure):''):''}</h4>${chips(STATUTS,sem.statut,'statut')}`:''}
  ${fiche?`<h4>Étape</h4>${chips(['À contacter','Contacté','RDV','Présenté','Out'],fiche.etape,'etape')}
  <h4>Suivi</h4>${chips(['À appeler','A répondu','Relancé','Sans réponse','Refuse'],fiche.suivi,'suivi')}`:''}
  <div class="actions"><button class="btn sec" data-act="fermer">Fermer</button></div>`;
  if(!f.open)f.showModal();
}
async function actionMenu(b){
  const a=b.dataset.act,v=b.dataset.v,{fiche,sem,pid}=MENU||{},f=$('#feuille');
  if(a==='fermer'){f.close();return}
  if(a==='rdv')return feuilleRdv(pid,sem?.id||null,fiche);
  if(a==='note')return feuilleNoteCand(fiche,sem,pid);
  try{
    if(a==='etape'||a==='suivi'){
      if(v===fiche[a])return;
      await changer(a,fiche.id,{[a]:v,avant:fiche[a]??null},async()=>{await DB.maj('candidats',fiche.id,{[a]:v});fiche[a]=v});
    }
    if(a==='statut'){
      if(v==='Placé'&&!confirm('« Placé » passera le poste en Pourvu. On continue ?'))return;
      const n={...sem,statut:v},x=extras(pid);
      await majSemaine({poste_id:+pid,cand:n},()=>{const i=x.candidats.findIndex(y=>y.id===n.id);x.candidats[i]=n},true);
    }
    menuCand({id:fiche?.id,pid,cid:sem?.id});afficher.garde=true;afficher();
  }catch{}
}
function feuilleNoteCand(fiche,sem,pid){
  const f=$('#feuille'),cible=fiche?'sa fiche':'la note du poste';
  f.innerHTML=`<form method="dialog" id="fnc"><h3>Note · ${esc(fiche?nomC(fiche):sem.nom)}</h3>
    <textarea id="nctexte" placeholder="Appel, retour, prochaine étape…" required></textarea>
    <p class="petit">Rangée dans ${cible}.</p>
    <div class="actions"><button class="btn" value="ok">Enregistrer</button><button class="btn sec" value="non" formnovalidate>Annuler</button></div></form>`;
  $('#nctexte').focus();
  $('#fnc').onsubmit=async e=>{if(e.submitter?.value!=='ok')return;e.preventDefault();const texte=$('#nctexte').value.trim();if(!texte)return;
    if(fiche){const tmp=-Date.now(),d=local().slice(0,16).replace('T',' '),l={id:tmp,candidat_id:fiche.id,entreprise_id:null,type:'Note',date:d,texte,origine:'Téléphone'};
      try{await changer('note',fiche.id,{tmp_id:tmp,candidat_id:fiche.id,entreprise_id:null,texte,date:d},()=>DB.ajout('activites',l));f.close()}catch{}}
    else{const x=extras(pid),t=(x.note?x.note+'\n':'')+sem.nom+' : '+texte;await majSemaine({poste_id:+pid,note:t},()=>{x.note=t})}};
}

function feuilleNote(pid){
  const x=extras(pid),f=$('#feuille');
  f.innerHTML=`<form method="dialog" id="fnote"><h3>Note du poste <span class="petit">· ${esc(clientCourt(poste(pid)))}</span></h3>
    <textarea id="pnote" placeholder="Où j'en suis sur ce poste">${esc(x.note||'')}</textarea>
    <div class="actions"><button class="btn" value="ok">Enregistrer</button><button class="btn sec" value="non">Annuler</button></div></form>`;
  f.showModal();
  $('#fnote').onsubmit=e=>{if(e.submitter?.value!=='ok')return;e.preventDefault();const t=$('#pnote').value.trim();majSemaine({poste_id:+pid,note:t},()=>{x.note=t})};
}
document.addEventListener('click',e=>{
  const k=e.target.closest('[data-cand]');if(k){menuCand({id:+k.dataset.cand});return}
  const r=e.target.closest('[data-rdv]');if(r){const [pid,cid]=r.dataset.rdv.split('|');cid?menuCand({pid,cid}):feuilleRdv(pid,null);return}
  const q=e.target.closest('[data-act]');if(q){actionMenu(q);return}
  const n=e.target.closest('[data-pnote]');if(n)feuilleNote(n.dataset.pnote)});
$('#feuille')?.addEventListener('click',e=>{if(e.target.id==='feuille')e.target.close()});

// ---------- Sourcing : trier les profils remontés en un geste ----------
const VERD={ok:'✅',mid:'🟠',bof:'❌'};
pages.sourcing=async(pid)=>{
  titre('Sourcing');
  const vus=S.candidats.filter(c=>c.base==='tri'&&!c.en_attente&&OUVERTS.includes(poste(c.poste_id)?.statut));
  const att=S.candidats.filter(c=>c.base==='tri'&&c.en_attente).length;
  const ids=[...new Set(vus.map(c=>c.poste_id))].sort((a,b)=>vus.filter(c=>c.poste_id==b).length-vus.filter(c=>c.poste_id==a).length);
  const choix=pid?+pid:null,l=vus.filter(c=>!choix||c.poste_id==choix).sort((a,b)=>(a.rang??1e9)-(b.rang??1e9)||String(b.cree||'').localeCompare(a.cree||''));
  return `<div class="filtres"><button class="${!choix?'on':''}" data-go="#sourcing">Tous ${vus.length}</button>${ids.map(i=>`<button class="${choix===i?'on':''}" data-go="#sourcing/${i}">${esc(clientCourt(poste(i)))} · ${esc(titreP(poste(i)))} ${vus.filter(c=>c.poste_id==i).length}</button>`).join('')}</div>
    ${l.map(c=>`<div class="src" id="src${c.id}"><div class="n">${VERD[c.verdict]||''} ${esc(nomC(c))}</div>
      <div class="s">${esc([c.titre,c.entreprise].filter(Boolean).join(' · '))}${c.ville?' · '+esc(c.ville):''}</div>
      ${!choix?`<div class="s">${esc(titreP(poste(c.poste_id)))} · ${esc(clientCourt(poste(c.poste_id)))}</div>`:''}
      ${c.note?`<p class="avis" data-ouvre>${esc(c.note)}</p>`:''}
      ${c.linkedin?`<p class="s" style="margin:6px 0 0"><a href="${esc(c.linkedin)}" target="_blank" rel="noopener">Voir le LinkedIn ›</a></p>`:''}
      <div class="gestes"><button class="oui" data-src="${c.id}|process">✅ Pipeline</button><button data-src="${c.id}|vivier">📁 Vivier</button><button data-src="${c.id}|attente">⏸ Attente</button><button class="non" data-src="${c.id}|ecarter">✕ Écarter</button></div></div>`).join('')
      ||'<p class="vide">Tout est trié. Le prochain lot arrive après le sourcing de la nuit.</p>'}
    ${att?`<p class="petit">${att} profil(s) en attente : ils restent sur le Mac (onglet Sourcing).</p>`:''}`;
};
const GESTES={process:[{base:'process',etape:'Contacté',dernier_contact:null,en_attente:0},'ajouté au pipeline'],vivier:[{base:'vivier',en_attente:0},'rangé au vivier'],
  attente:[{en_attente:1},'mis en attente'],ecarter:[{base:'ecarte',en_attente:0},'écarté']};
async function gesteSourcing(b){
  const [id,a]=b.dataset.src.split('|'),c=S.candidats.find(x=>x.id==id),[vals0,mot]=GESTES[a],vals={...vals0};
  if(a==='process')vals.dernier_contact=auj();
  const carte=$('#src'+id);carte.style.opacity=.4;
  try{await changer('cand_maj',c.id,{vals,texte:`Sourcing sur le téléphone : ${mot}`},async()=>{await DB.maj('candidats',c.id,vals);Object.assign(c,vals)});
    carte.remove();toast(nomC(c)+' '+mot)}catch{carte.style.opacity=1}
}

// ---------- Commercial : clients, relances, offres repérées, campagnes ----------
const ST_OFFRE=['Brouillons prêts','Envoyé','En cours','Réponse positive','Réponse négative','Réponse','Pas d\'email','Poste pourvu','Écarté par Lou'];
pages.commercial=async(onglet)=>{
  titre('Commercial');onglet=onglet||pages.commercial.o||'clients';pages.commercial.o=onglet;
  const a=auj(),rel=S.entreprises.filter(e=>e.relance&&!e.origine_wom).sort((x,y)=>x.relance.localeCompare(y.relance));
  const nbRel=rel.filter(e=>e.relance<=a).length,rep=S.sequences.filter(x=>x.statut==='repondu');
  const tabs=[['clients','Clients'],['relances','Relances'+(nbRel?` (${nbRel})`:'')],['offres','Offres'],['campagnes','Campagnes'+(rep.length?` (${rep.length})`:'')]];
  let corps='';
  if(onglet==='clients')corps=await pages.clients(true);
  if(onglet==='relances')corps=rel.length?`<div class="liste">${rel.map(e=>`<a class="ligne" href="#e/${e.id}"><span class="t"><span class="n">${esc(e.nom)}</span><span class="s">${esc(e.etape||'')}</span></span>${tag(e.relance<a?'en retard · '+dateFr(e.relance):e.relance===a?'aujourd\'hui':dateFr(e.relance),e.relance<=a?'bad':'gris')}</a>`).join('')}</div>
    <p class="petit">Les relances des entreprises venues du CRM WOM restent sur le Mac.</p>`:'<p class="vide">Aucune relance prévue dans les 14 jours.</p>';
  if(onglet==='offres'){const f=pages.commercial.fo||'Brouillons prêts',os=S.offres.filter(o=>f==='toutes'||o.statut===f).sort((x,y)=>String(y.cree).localeCompare(x.cree));
    const sts=[...new Set(S.offres.map(o=>o.statut).filter(Boolean))];
    corps=`<div class="filtres">${['toutes',...sts].map(x=>`<button class="${x===f?'on':''}" data-fo="${esc(x)}">${esc(x==='toutes'?'Toutes':x)} ${x==='toutes'?S.offres.length:S.offres.filter(o=>o.statut===x).length}</button>`).join('')}</div>
    <div class="liste">${os.slice(0,150).map(o=>`<div class="champ offre" style="align-items:flex-start"><span class="v"><b>${esc(o.entreprise)}</b>${o.note?` <span class="tag gris">${esc(o.note)}/10</span>`:''}<br>${esc(o.poste||'')}<br><span class="petit">${esc(o.lieu||'')}${o.cree?' · repérée le '+dateFr(o.cree.slice(0,10)):''}</span>
      ${o.contact_rh?`<details><summary class="petit">Contacts</summary><div class="petit texte">${esc(o.contact_rh)}${o.contact_ops?'\n'+esc(o.contact_ops):''}</div></details>`:''}
      ${o.lien?`<a class="petit" href="${esc(o.lien)}" target="_blank" rel="noopener">Voir l'annonce ›</a>`:''}${o.entreprise_id&&S.entreprises.some(e=>e.id===o.entreprise_id)?` · <a class="petit" href="#e/${o.entreprise_id}">Fiche entreprise ›</a>`:''}</span>
      <select data-offre="${o.id}" aria-label="Statut de l'offre">${ST_OFFRE.concat(ST_OFFRE.includes(o.statut)?[]:[o.statut]).map(x=>`<option ${x===o.statut?'selected':''}>${esc(x)}</option>`).join('')}</select></div>`).join('')||'<p class="vide" style="padding:12px">Rien ici.</p>'}</div>`}
  if(onglet==='campagnes'){const ordre={repondu:0,en_cours:1,brouillon:2},lib={repondu:'a répondu',en_cours:'en cours',brouillon:'brouillon'};
    const l=[...S.sequences].sort((x,y)=>(ordre[x.statut]-ordre[y.statut])||String(y.reponse_le||y.envoye_le||'').localeCompare(x.reponse_le||x.envoye_le||''));
    corps=`<div class="liste">${l.slice(0,200).map(x=>`<a class="ligne" ${x.entreprise_id&&S.entreprises.some(e=>e.id===x.entreprise_id)?`href="#e/${x.entreprise_id}"`:''}><span class="t"><span class="n">${esc(x.entreprise||'')}</span><span class="s">${esc([x.contact,x.poste].filter(Boolean).join(' · '))}${x.envoye_le?' · envoyé le '+dateFr(x.envoye_le):''}${x.reponse?' · '+esc(x.reponse):''}</span></span>${tag(lib[x.statut]||x.statut,x.statut==='repondu'?(x.reponse==='negative'?'bad':'ok'):x.statut==='brouillon'?'gris':'')}</a>`).join('')}</div>`}
  return `<div class="onglets">${tabs.map(([k,l])=>`<button class="${k===onglet?'on':''}" data-go="#commercial/${k}">${l}</button>`).join('')}</div>${corps}`;
};
document.addEventListener('click',e=>{
  const g=e.target.closest('[data-go]');if(g){location.hash=g.dataset.go;return}
  const s=e.target.closest('[data-src]');if(s){gesteSourcing(s);return}
  const fo=e.target.closest('[data-fo]');if(fo){pages.commercial.fo=fo.dataset.fo;afficher.garde=true;afficher();return}
  const av=e.target.closest('[data-ouvre]');if(av)av.classList.toggle('ouvert');
});
document.addEventListener('change',async e=>{
  const t=e.target;
  if(t.dataset.offre){const o=S.offres.find(x=>x.id==t.dataset.offre),avant=o.statut,v=t.value;
    try{await changer('offre_maj',o.id,{vals:{statut:v},avant},async()=>{await DB.maj('offres',o.id,{statut:v});o.statut=v})}catch{t.value=avant}}
  if(t.id==='erelance'){const id=+t.dataset.ent,x=S.entreprises.find(y=>y.id===id),avant=x.relance,v=t.value||null;
    try{await changer('entreprise_maj',id,{vals:{relance:v},avant},async()=>{await DB.maj('entreprises',id,{relance:v});x.relance=v})}catch{t.value=avant||''}}
});

// ---------- Trésorerie (lue depuis l'outil du Mac, statut modifiable) ----------
const eur=n=>(+n||0).toLocaleString('fr-FR',{maximumFractionDigits:0})+' €';
const ST_R=['À facturer','Facturé','Encaissé'];
const statutR=r=>r.statut==='Encaissé'?'Encaissé':(r.statut==='Facturé'&&!(r.facture&&r.facture>auj()))?'Facturé':'À facturer';
pages.treso=async()=>{
  titre('Trésorerie');
  const T=S.kv.treso;if(!T||!T.recettes)return'<p class="vide">Pas encore de trésorerie en ligne : elle arrivera au prochain passage du Mac.</p>';
  const P=T.params||{},Y=new Date().getFullYear(),obj=+((P.objectifs||{})[Y])||0,taux=+P.taux||0;
  const plY=T.recettes.filter(r=>(r.signature||'').startsWith(Y+'')).reduce((a,r)=>a+(+r.montant||0),0);
  const attente=T.recettes.filter(r=>r.statut!=='Encaissé'),attT=attente.reduce((a,r)=>a+(+r.montant||0),0);
  const encY=T.recettes.filter(r=>r.statut==='Encaissé'&&(r.encaisse||r.facture||'').startsWith(Y+'')).reduce((a,r)=>a+(+r.montant||0),0);
  const ligne=r=>{const st=statutR(r);return `<div class="champ" style="align-items:flex-start"><span class="v"><b>${esc(r.client)}</b> · ${eur(r.montant)}<br><span class="petit">${esc(r.poste||'')}${r.candidat?' · '+esc(r.candidat):''}${r.facture?' · facture '+dateFr(r.facture):''}${st==='Encaissé'&&r.encaisse?' · encaissé le '+dateFr(r.encaisse):''}</span></span>
    <select data-recette="${esc(r.id)}" aria-label="Statut ${esc(r.client)}" style="flex:none;width:118px">${ST_R.map(x=>`<option ${x===st?'selected':''}>${x}</option>`).join('')}</select></div>`};
  const tri=(a,b)=>(a.facture||'9').localeCompare(b.facture||'9');
  return `<div class="carte"><div class="chiffres" style="margin:0;gap:14px;flex-direction:column">
      <div><b style="font-size:22px">${eur(plY)}</b> <span class="petit">placés en ${Y}${obj?` sur ${eur(obj)} (${Math.round(plY/obj*100)} %)`:''}</span></div>
      <div><b style="font-size:22px">${eur(attT)}</b> <span class="petit">en attente de paiement</span></div>
      <div><b style="font-size:18px">${eur(encY)}</b> <span class="petit">encaissés en ${Y} · environ ${eur(encY*(1-taux/100))} après ${taux} % de cotisations</span></div></div></div>
    <h2>En attente · ${attente.length}</h2><div class="liste">${attente.sort(tri).map(ligne).join('')||'<p class="vide" style="padding:12px">Rien en attente.</p>'}</div>
    <details><summary>Déjà encaissé</summary><div class="liste">${T.recettes.filter(r=>r.statut==='Encaissé').sort((a,b)=>String(b.encaisse||'').localeCompare(a.encaisse||'')).map(ligne).join('')}</div></details>
    <p class="petit" style="margin-top:14px">Pour ajouter une recette ou une charge : sur le Mac, onglet Trésorerie.</p>`;
};
document.addEventListener('change',async e=>{
  const t=e.target;if(!t.dataset.recette)return;
  const T=S.kv.treso,r=T.recettes.find(x=>x.id===t.dataset.recette),avant=statutR(r),v=t.value;
  const ch={recette_id:r.id,statut:v,avant};if(v==='Encaissé'&&!r.encaisse)ch.encaisse=auj();if(v==='Facturé'&&!r.facture)ch.facture=auj();
  try{await changer('treso',null,ch,async()=>{Object.assign(r,ch);delete r.recette_id;delete r.avant;T.maj=new Date().toISOString();T.par='Lou (téléphone)';await DB.majKv('treso',JSON.stringify(T))});afficher.garde=true;afficher()}catch{t.value=avant}
});

function ligneCand(c){const p=poste(c.poste_id);return `<button class="ligne" data-cand="${c.id}"><span class="t"><span class="n">${esc(nomC(c))}</span><span class="s">${esc([c.titre,p?clientCourt(p):''].filter(Boolean).join(' · '))||'&nbsp;'}</span></span>${A_TRAITER.includes(c.suivi)?tag(c.suivi,'warn'):tag(c.etape,coulEtape(c.etape))}</button>`}
function ligneTodo(t){const p=t.poste_id?poste(t.poste_id):null;return `<label class="todo ${t.fait?'fait':''}"><input type="checkbox" data-todo="${t.id}" ${t.fait?'checked':''}><span class="t">${esc(t.texte)}${t.echeance||p?`<span class="s"><br>${[t.echeance?dateFr(t.echeance):'',p?clientCourt(p):''].filter(Boolean).join(' · ')}</span>`:''}</span></label>`}
function blocNotes(notes){notes=[...notes].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||b.id-a.id);
  if(!notes.length)return'<p class="vide">Pas de note en ligne.</p>';
  const montre=n=>`<div class="note ${n.id<0?'attente':''}"><div class="d">${dateFr(n.date)}${n.type?' · '+esc(n.type):''}</div><div class="x">${esc(n.texte)}</div></div>`;
  return `<div class="liste">${notes.slice(0,15).map(montre).join('')}</div>${notes.length>15?`<details><summary>${notes.length-15} notes plus anciennes</summary><div class="liste">${notes.slice(15).map(montre).join('')}</div></details>`:''}`}
function titre(t,retour){$('#titre').textContent=t;$('#retour').hidden=!retour}

function remplirListeCand(){
  const f=pages.candidats.f||'tous',q=(pages.candidats.q||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  let l=S.candidats.filter(c=>f==='sourcing'?c.base==='tri':c.base!=='tri'&&(f==='tous'||(f==='traiter'?A_TRAITER.includes(c.suivi):c.etape===f)));
  if(q)l=l.filter(c=>norm([c.prenom,c.nom,c.titre,c.entreprise,c.ville,poste(c.poste_id)?.client].join(' ')).includes(q));
  $('#lcand').innerHTML=l.slice(0,200).map(ligneCand).join('')||'<p class="vide" style="padding:12px">Personne.</p>';
  $('#ncand').textContent=l.length+' candidat(s)'+(l.length>200?' · 200 affichés, affine la recherche':'');
}

// ---------- navigation ----------
async function afficher(){
  const h=(location.hash||'#aujourdhui').slice(1),[nom,id]=h.split('/');
  const f=pages[nom]?nom:'aujourdhui';
  document.querySelectorAll('#bas a').forEach(a=>a.classList.toggle('on',a.dataset.p===({poste:'postes',c:'',candidats:'',e:'commercial',clients:'commercial'}[f]??f)));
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
  const f=e.target;if(!['ajnote','ajtodo'].includes(f.id))return;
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
