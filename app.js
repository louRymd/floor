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
const IC={tel:'<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',note:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',fiche:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',tache:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8 12 3 3 5-6"/>',in:'<path d="M4 4h16v16H4zM9 9v6M9 9h.01M13 15v-3a2 2 0 0 1 4 0v3"/>'};
const ico=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const initiales=n=>String(n||'?').trim().split(/[\s-]+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase()||'?';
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

function toast(t,annuler){const e=$('#toast');e.textContent=t;if(annuler){const b=document.createElement('button');b.textContent='Annuler';b.className='annuler';b.onclick=()=>{e.hidden=true;annuler()};e.append(b)}e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,annuler?5000:2600)}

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
    const a=auj(),prochains=rdv.filter(c=>c.date&&c.date>=a&&!['Placé','Arrêté','Décision'].includes(c.statut)).sort((x,y)=>(x.date+(x.heure||'')).localeCompare(y.date+(y.heure||'')));
    const acaler=rdv.filter(c=>c.statut==='Entretien à caler'||(['Entretien','2e entretien'].includes(c.statut)&&(!c.date||c.date<a)));
    const decision=rdv.filter(c=>c.statut==='Décision');
    const chez=rdv.filter(c=>!['Placé','Arrêté'].includes(c.statut)).sort((x,y)=>{const k=c=>c.date&&c.date>=a?'0'+c.date+(c.heure||''):c.statut==='Décision'?'1':c.statut==='Entretien à caler'?'2':'3';return k(x).localeCompare(k(y))});
    const traiter=S.candidats.filter(c=>A_TRAITER.includes(c.suivi)&&c.base!=='tri'&&c.etape!=='Out'&&OUVERTS.includes(poste(c.poste_id)?.statut));
    const todos=S.todos.filter(t=>!t.fait).sort((x,y)=>(x.rang??999)-(y.rang??999)||String(x.echeance||'9').localeCompare(String(y.echeance||'9')));
    const faits=S.todos.filter(t=>t.fait).sort((x,y)=>String(y.fait_le).localeCompare(String(x.fait_le))).slice(0,5);
    const quand=c=>{const d=new Date(c.date+'T12:00'),j=Math.round((d-new Date(a+'T12:00'))/864e5);return (j===0?'Aujourd\'hui':j===1?'Demain':d.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'short'}))+(c.heure?' · '+c.heure:'')};
    const h=prochains[0],ficheH=h?relier({pid:h.p.id,cid:h.id}).fiche:null,telH=(ficheH?.telephone||'').replace(/[^\d+]/g,'');
    const actions=[
      ...acaler.map(c=>({av:c.nom,t:c.nom,s:(c.statut==='Entretien à caler'?'Entretien à caler':'Entretien à recaler')+' · '+clientCourt(c.p),go:'Caler',urg:1,attr:`data-rdv="${c.p.id}|${esc(c.id)}"`})),
      ...decision.map(c=>({av:c.nom,t:c.nom,s:'Attend la décision · '+clientCourt(c.p),go:'Relancer',attr:`data-rdv="${c.p.id}|${esc(c.id)}"`}))];
    const lib={'A répondu':['A répondu à ton message','Répondre'],'À appeler':['À appeler','Appeler'],'Brouillon prêt':['Brouillon prêt à envoyer','Envoyer']};
    const depuis=c=>c.dernier_contact?' le '+dateFr(String(c.dernier_contact).slice(0,10)):'';
    const attente=traiter.map(c=>({id:c.id,av:nomC(c),t:nomC(c),s:lib[c.suivi][0]+depuis(c)+' · '+titreP(poste(c.poste_id)),go:lib[c.suivi][1],urg:c.suivi==='A répondu',attr:`data-cand="${c.id}"`,k:c.suivi}))
      .sort((x,y)=>(x.k==='A répondu'?0:1)-(y.k==='A répondu'?0:1));
    const ligneA=x=>`<button class="ligne" ${x.attr}><span class="av">${esc(initiales(x.av))}</span><span class="t"><span class="n">${esc(x.t)}</span><span class="s">${esc(x.s)||'&nbsp;'}</span></span><span class="go ${x.urg?'urg':''}">${esc(x.go)}</span></button>`;
    const nb=actions.length+todos.length+attente.length;
    const etapeMax=p=>{const cs=S.candidats.filter(c=>c.poste_id==p.id&&c.base!=='tri'),ch=(ex[p.id]?.candidats||[]).filter(c=>c.statut!=='Arrêté');
      if(ch.some(c=>c.statut==='Décision'))return[5,'décision en attente'];if(ch.some(c=>/ntretien/.test(c.statut)))return[4,ch.length+' chez le client'];
      if(ch.length||cs.some(c=>c.etape==='Présenté'))return[3,(ch.length||cs.filter(c=>c.etape==='Présenté').length)+' présenté(s)'];
      if(cs.some(c=>c.etape==='RDV'))return[2,cs.filter(c=>c.etape==='RDV').length+' en RDV'];if(cs.some(c=>c.etape==='Contacté'))return[1,cs.filter(c=>c.etape==='Contacté').length+' contacté(s)'];return[0,'à lancer']};
    return `
    <p class="date">${new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'}).replace(/^./,x=>x.toUpperCase())}</p>
    ${(new Date().getHours()>=16||new Date().getHours()<10)?carteSourcing(false):''}
    <h1 class="bonjour">Bonjour Lou,<br>${nb?nb+' chose'+(nb>1?'s':'')+' à faire':'tout est calme'}</h1>
    ${chez.length?`<h2>Chez le client <small>${chez.length}</small></h2>
    <div class="pods">${chez.map(c=>{const j=c.date&&c.date>=a?Math.round((new Date(c.date+'T12:00')-new Date(a+'T12:00'))/864e5):null;
      const bas=j===null?({'Entretien à caler':'à caler','Décision':'décision attendue','Présenté':'présenté'}[c.statut]||String(c.statut||'').toLowerCase()):(j===0?'Aujourd\'hui':j===1?'Demain':new Date(c.date+'T12:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'}))+(c.heure?' · '+c.heure:'');
      return `<button class="pod ${j!==null&&j<=1?'proche':''} ${j===null?'sans':''}" data-rdv="${c.p.id}|${esc(c.id)}"><span class="rond">${esc(initiales(c.nom))}</span><b>${esc(String(c.nom).split(' ')[0])}</b><span class="pp">${esc(titreP(c.p))}</span><span class="pd">${esc(bas)}</span></button>`}).join('')}</div>`:''}
    <h2>À faire <small>toucher pour agir</small></h2>
    ${actions.length?`<div class="liste">${actions.map(ligneA).join('')}</div>`:'<p class="vide">Aucun entretien à caler.</p>'}
    ${attente.length?`<h2>Candidats qui attendent <small>${attente.length}</small></h2><p class="petit" style="margin:-4px 2px 10px">Glisse une ligne sur le côté si tu n'as rien à faire avec.</p>
      <div class="liste" id="attente">${attente.map((x,i)=>ligneA(x).replace('<button class="ligne"',`<button class="ligne glisse" data-glisse="${x.id}"${i>=8?' hidden':''}`)).join('')}</div>
      ${attente.length>8?`<button class="btn sec" style="width:100%" id="voirtout">Voir les ${attente.length-8} autres</button>`:''}`:''}
    <h2>Mes tâches <small>${todos.length||''}</small></h2>
    <div class="liste" id="todos">
      ${todos.map(ligneTodo).join('')}
      <form class="ajout" id="ajtodo"><input id="ttexte" placeholder="Nouvelle tâche" aria-label="Nouvelle tâche" required><button class="btn">Ajouter</button></form>
    </div>
    ${faits.length?`<details><summary>Faites récemment</summary><div class="liste">${faits.map(ligneTodo).join('')}</div></details>`:''}
    <h2>Postes ouverts <small><a href="#postes">tout voir</a></small></h2>
    <div class="defile">${ouverts.filter(p=>!p.masque).map(p=>{const [n,txt]=etapeMax(p);return `<a class="pc" href="#poste/${p.id}"><b>${esc(titreP(p))}</b><em>${esc(clientCourt(p))}</em><div class="pip">${[1,2,3,4,5].map(k=>`<i class="${k<=n?'f':''}"></i>`).join('')}</div><div class="n">${esc(txt)}</div></a>`}).join('')}</div>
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
      <button class="btn" style="width:100%;margin-top:14px" data-cand="${c.id}">Pour faire quoi ?</button></div>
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
  const peutRdv=p&&OUVERTS.includes(p.statut);
  f.innerHTML=`<div class="qui"><span class="av">${esc(initiales(nom))}</span><div><h3>${esc(nom)}</h3><div class="petit">${esc([fiche?.titre,p?clientCourt(p):'',sem?.date?'entretien '+dateFr(sem.date)+(sem.heure?' '+sem.heure:''):''].filter(Boolean).join(' · '))}</div></div></div>
  <h4>Pour faire quoi ?</h4>
  <div class="tuiles">
    ${peutRdv?`<button class="main" data-act="rdv">${ico('cal')}${sem?.date?'Modifier l\'entretien':'Caler l\'entretien'}</button>`:''}
    ${tel?`<a class="${peutRdv?'':'main'}" href="tel:${esc(tel)}">${ico('tel')}Appeler</a>`:''}
    ${fiche?.email?`<a href="mailto:${esc(fiche.email)}">${ico('mail')}E-mail</a>`:''}
    <button data-act="note">${ico('note')}Noter</button>
    ${fiche?`<a href="#c/${fiche.id}" data-act="fermer">${ico('fiche')}Sa fiche</a>`:''}
    ${fiche?.linkedin?`<a href="${esc(fiche.linkedin)}" target="_blank" rel="noopener">${ico('in')}LinkedIn</a>`:''}
  </div>
  ${sem?`<h4>Chez le client, en un geste</h4>${chips(STATUTS,sem.statut,'statut')}`:''}
  ${fiche?`<h4>Où en est ${esc(fiche.prenom||'la personne')}</h4>${chips(['À contacter','Contacté','RDV','Présenté','Out'],fiche.etape,'etape')}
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
  const r=e.target.closest('[data-rdv]');if(r){const [pid,cid]=r.dataset.rdv.split('|');r.dataset.direct?feuilleRdv(pid,cid):cid?menuCand({pid,cid}):feuilleRdv(pid,null);return}
  const q=e.target.closest('[data-act]');if(q){actionMenu(q);return}
  const n=e.target.closest('[data-pnote]');if(n)feuilleNote(n.dataset.pnote)});
$('#feuille')?.addEventListener('click',e=>{if(e.target.id==='feuille')e.target.close()});

// ---------- Sourcing : trier les profils remontés en un geste ----------
// ---------- Sourcing de demain : Lou dit, poste par poste, ce qu'on fait au prochain passage (10h, lundi au vendredi) ----------
const CHOIX_S=[['continuer','On continue'],['boost','Coup de boost'],['sauter','Pas demain'],['arreter','Stop']];
function prochainSourcing(){const d=new Date();if(d.getDay()>=1&&d.getDay()<=5&&d.getHours()<10)return d;
  do{d.setDate(d.getDate()+1)}while(d.getDay()===0||d.getDay()===6);return d}
const jourIso=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
function choixSourcing(){const pour=jourIso(prochainSourcing()),c={...((S.kv.sourcing_choix||{})[pour]||{})};
  for(const a of S.attente)if(a.type==='sourcing'&&a.valeur?.pour===pour)c[a.cible_id]=a.valeur.choix;return {pour,c}}
function carteSourcing(complete){
  const {pour,c}=choixSourcing(),d=new Date(pour+'T10:00'),auj0=jourIso(new Date());
  const dem=new Date();dem.setDate(dem.getDate()+1);const quand=(pour===auj0?'ce matin':pour===jourIso(dem)?'demain':d.toLocaleDateString('fr-FR',{weekday:'long'}))+' à 10h';
  const actifs=S.postes.filter(p=>p.statut==='Sourcing en cours'),pause=S.postes.filter(p=>p.statut==='En pause');
  const restants=actifs.filter(p=>!c[p.id]).length;
  if(!complete&&!restants)return '';
  return `<section class="cs-reglage" id="reglage"><h2 style="margin-top:0">Sourcing ${esc(quand)} <small>${restants?restants+' à régler':'tout est réglé'}</small></h2>
    <p class="petit" style="margin:-4px 2px 10px">Sans réponse, on continue comme avant.</p>
    ${actifs.map(p=>`<div class="rg"><div class="rg-t"><b>${esc(titreP(p))}</b><span class="petit">${esc(clientCourt(p))}</span></div>
      <div class="seg">${CHOIX_S.map(([k,l])=>`<button class="${(c[p.id]||'')===k?'on '+k:''}" data-rg="${p.id}|${k}">${l}</button>`).join('')}</div></div>`).join('')}
    ${pause.length?`<details ${complete?'open':''}><summary>En pause (${pause.length})</summary>${pause.map(p=>`<div class="rg"><div class="rg-t"><b>${esc(titreP(p))}</b><span class="petit">${esc(clientCourt(p))}</span></div>
      <div class="seg">${c[p.id]==='reprendre'?'<button class="on continuer" disabled>Reprend '+esc(quand)+'</button>':`<button data-rg="${p.id}|reprendre">Reprendre</button>`}</div></div>`).join('')}</details>`:''}
  </section>`;
}
async function reglerSourcing(b){
  const [pid,choix]=b.dataset.rg.split('|'),p=poste(pid),{pour}=choixSourcing();
  if(choix==='arreter'&&!confirm(`Mettre « ${titreP(p)} » en pause jusqu'à ce que tu le reprennes ?`))return;
  try{await changer('sourcing',+pid,{choix,pour},async()=>{S.attente.push({type:'sourcing',cible_id:+pid,valeur:{choix,pour}});
      if(choix==='arreter')p.statut='En pause';if(choix==='reprendre')p.statut='Sourcing en cours'});
    majBadge();afficher.garde=true;afficher()}catch{}
}
function majBadge(){try{const {c}=choixSourcing(),n=S.postes.filter(p=>p.statut==='Sourcing en cours'&&!c[p.id]).length,h=new Date().getHours();
  const voir=n&&(h>=16||h<10);document.querySelector('#bas a[data-p=sourcing]')?.classList.toggle('pastille',!!voir);
  if(navigator.setAppBadge)voir?navigator.setAppBadge(n):navigator.clearAppBadge()}catch{}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-rg]');if(b)reglerSourcing(b)});

// ---------- Sourcing façon Tinder : une pile de profils par poste ----------
const VERDICT={ok:['Excellent','ok'],mid:['Transférable','warn'],bof:['Bof','gris']};
const aTrier=(tard)=>S.candidats.filter(c=>c.base==='tri'&&!!c.en_attente===!!tard&&OUVERTS.includes(poste(c.poste_id)?.statut));
const ordreTri=(a,b)=>(a.rang??1e9)-(b.rang??1e9)||String(b.cree||'').localeCompare(a.cree||'');
let PILE={pid:null,tard:false,fait:[]};
pages.sourcing=async(pid)=>{
  const vus=aTrier(),ids=[...new Set(vus.map(c=>c.poste_id))].sort((a,b)=>vus.filter(c=>c.poste_id==b).length-vus.filter(c=>c.poste_id==a).length);
  if(!pid){
    titre('Sourcing');
    return `${carteSourcing(true)}<h1 class="bonjour" style="font-size:30px;margin-top:22px">${vus.length?vus.length+' profil'+(vus.length>1?'s':'')+' à trier':'Tout est trié'}</h1>
    ${ids.concat([...new Set(aTrier(true).map(c=>c.poste_id))].filter(i=>!ids.includes(i))).map(i=>{const p=poste(i),n=vus.filter(c=>c.poste_id==i),t=aTrier(true).filter(c=>c.poste_id==i).length;return `<a class="ligne" href="#sourcing/${i}"><span class="av" style="background:var(--accent);color:#fff">${n.length}</span><span class="t"><span class="n">${esc(titreP(p))}</span><span class="s">${esc(clientCourt(p))} · ${n.filter(c=>c.verdict==='ok').length} excellent(s)${t?' · '+t+' pour plus tard':''}</span></span><span class="fl">›</span></a>`}).join('')
      ||'<p class="vide">Le prochain lot arrive après le sourcing de la nuit.</p>'}
    <p class="petit" style="margin-top:14px">Dans chaque poste : glisse à droite pour que le profil soit contacté, à gauche pour l'écarter.</p>`;
  }
  const tard=String(pid).endsWith('t');pid=parseInt(pid);
  const p=poste(pid);titre(p?(tard?'Plus tard · ':'')+titreP(p):'Sourcing',true);
  if(PILE.pid!==pid||PILE.tard!==tard)PILE={pid,tard,fait:[]};
  const nt=aTrier(true).filter(c=>c.poste_id==pid).length;
  return `${tard?`<p class="petit" style="margin:0 2px 8px">Les profils que tu as mis de côté. <a href="#sourcing/${pid}">Retour à la pile</a></p>`:nt?`<a class="plustard-lien" href="#sourcing/${pid}t">${nt} profil${nt>1?'s':''} mis de côté pour plus tard ›</a>`:''}
    <div class="pile" id="pile"></div>
    <div class="boutons-pile"><button class="rond-b non" data-pile="ecarter" aria-label="Écarter">✕</button><button class="rond-b petit-b" data-pile="annuler" aria-label="Annuler le dernier">↺</button><button class="rond-b petit-b" data-pile="tard" aria-label="Plus tard">Plus<br>tard</button><button class="rond-b petit-b" data-pile="vivier" aria-label="Ranger au vivier">Vivier</button><button class="rond-b oui" data-pile="contacter" aria-label="À contacter">✓</button></div>
    <p class="petit" id="pilecompte" style="text-align:center"></p>`;
};
function grilleHtml(c){const g=c.grille;if(!g||!g.lignes)return '';
  const mk=o=>o===1?'<i class="gk ok">✓</i>':o===0?'<i class="gk ko">✕</i>':'<i class="gk q">?</i>';
  return `<div class="grille">${g.score?`<b class="cs-t">Critères du poste <span class="score">${esc(g.score)}</span></b>`:''}
    ${g.lignes.map((l,i)=>`<div class="gl${i===3?' sep':''}">${mk(l.ok)}<span class="gc">${esc(l.c)}</span><span class="gv">${esc(l.v||'')}</span></div>`).join('')}</div>`}
function carteSrc(c,dessous){
  const [v,cl]=VERDICT[c.verdict]||['',''];
  return `<article class="carte-src${dessous?' dessous':''}" data-id="${c.id}">
    <span class="tampon oui-t">CONTACTER</span><span class="tampon non-t">NON</span>
    <div class="cs-haut"><span class="rond">${esc(initiales(nomC(c)))}</span>${v?`<span class="tag ${cl}">${v}</span>`:''}</div>
    <h3>${esc(nomC(c))}</h3>
    <p class="cs-poste">${esc([c.titre,c.entreprise].filter(Boolean).join(' · '))||'&nbsp;'}</p>
    ${c.ville?`<p class="cs-ville">${esc(c.ville)}</p>`:''}
    <div class="chiffres">${c.annees_exp?tag(c.annees_exp+' an'+(+c.annees_exp>1?'s':'')+' d\'exp.','gris'):''}${c.source?tag(c.source,'gris'):''}</div>
    ${grilleHtml(c)}
    <div class="cs-avis">${c.parcours?`<b class="cs-t">Parcours</b>${esc(c.parcours)}`:''}${c.note?`<b class="cs-t">Avis du sourcing</b>${esc(c.note)}`:''}${!c.parcours&&!c.note?'<span class="petit">Rien de lu sur son parcours.</span>':''}
      ${(c.parcours||'').length+(c.note||'').length<220?'<p class="cs-maigre">Parcours peu détaillé : regarde son LinkedIn avant de choisir.</p>':''}</div>
    ${c.linkedin?`<a class="cs-lien ${(c.parcours||'').length+(c.note||'').length<220?'fort':''}" href="${esc(c.linkedin)}" target="_blank" rel="noopener">Voir son LinkedIn ›</a>`:''}
  </article>`;
}
function dessinerPile(){
  const el=$('#pile');if(!el)return;
  const l=aTrier(PILE.tard).filter(c=>c.poste_id==PILE.pid).sort(ordreTri);
  $('#pilecompte').textContent=l.length?`${l.length} profil${l.length>1?'s':''} à trier`:'';
  el.innerHTML=l.length?l.slice(0,2).reverse().map((c,i,arr)=>carteSrc(c,arr.length===2&&i===0)).join(''):`<div class="pile-vide"><b>${PILE.tard?'Plus rien de côté':'Tout est trié pour ce poste'}</b><span class="petit">${PILE.tard?'Tous tes profils mis de côté sont triés.':'Le prochain lot arrive après le sourcing de la nuit.'}</span><a class="btn sec" href="${PILE.tard?'#sourcing/'+PILE.pid:'#sourcing'}">${PILE.tard?'Retour à la pile':'Autres postes'}</a></div>`;
  document.querySelectorAll('.boutons-pile [data-pile]:not([data-pile=annuler])').forEach(b=>b.disabled=!l.length);
  const ann=document.querySelector('[data-pile=annuler]');if(ann)ann.disabled=!PILE.fait.length;
  const haut=el.querySelector('.carte-src:not(.dessous)');if(haut)glisserCarte(haut);
}
function glisserCarte(k){
  let x0=0,y0=0,dx=0,actif=false,vertical=false;
  k.addEventListener('pointerdown',e=>{if(e.target.closest('a'))return;actif=true;vertical=false;x0=e.clientX;y0=e.clientY;dx=0;k.style.transition='none';k.setPointerCapture(e.pointerId)});
  k.addEventListener('pointermove',e=>{if(!actif)return;dx=e.clientX-x0;const dy=e.clientY-y0;
    if(!vertical&&Math.abs(dy)>Math.abs(dx)+6&&Math.abs(dx)<12){vertical=true}
    if(vertical)return;
    k.style.transform=`translateX(${dx}px) rotate(${dx/18}deg)`;
    k.querySelector('.oui-t').style.opacity=Math.max(0,Math.min(1,dx/90));k.querySelector('.non-t').style.opacity=Math.max(0,Math.min(1,-dx/90))});
  const fin=()=>{if(!actif)return;actif=false;if(vertical||Math.abs(dx)<100){k.style.transition='transform .25s';k.style.transform='';k.querySelectorAll('.tampon').forEach(t=>t.style.opacity=0);return}
    decider(dx>0?'contacter':'ecarter',k)};
  k.addEventListener('pointerup',fin);k.addEventListener('pointercancel',fin);
}
const DECISIONS={tard:[{en_attente:1},'mis de côté pour plus tard'],contacter:[{base:'process',etape:'À contacter',en_attente:0},'à contacter'],ecarter:[{base:'ecarte',en_attente:0},'écarté'],vivier:[{base:'vivier',en_attente:0},'rangé au vivier']};
async function decider(a,k){
  k=k||document.querySelector('.carte-src:not(.dessous)');if(!k)return;
  const c=S.candidats.find(x=>x.id==k.dataset.id),[vals,mot]=DECISIONS[a],avant={base:c.base,etape:c.etape??null,en_attente:c.en_attente||0};
  const sens=a==='contacter'?1:a==='ecarter'?-1:0;
  if(a==='tard'&&PILE.tard)return;
  k.style.transition='transform .3s,opacity .3s';k.style.transform=sens?`translateX(${sens*130}%) rotate(${sens*18}deg)`:'translateY(-30%) scale(.9)';k.style.opacity=0;
  try{await changer('cand_maj',c.id,{vals,texte:`Sourcing sur le téléphone : ${mot}`},async()=>{await DB.maj('candidats',c.id,vals);Object.assign(c,vals)});
    PILE.fait.push({id:c.id,avant,mot});setTimeout(dessinerPile,250);
    if(a==='contacter')toast(nomC(c)+' : à contacter');if(a==='tard')toast(nomC(c)+' : pour plus tard');if(a==='tard'&&!PILE.tard)setTimeout(()=>{afficher.garde=true;afficher()},260)}
  catch{k.style.transform='';k.style.opacity=1}
}
async function annulerPile(){
  const d=PILE.fait.pop();if(!d)return;const c=S.candidats.find(x=>x.id===d.id),vals={base:'tri',etape:d.avant.etape,en_attente:d.avant.en_attente};
  try{await changer('cand_maj',c.id,{vals,texte:`Sourcing sur le téléphone : « ${d.mot} » annulé`},async()=>{await DB.maj('candidats',c.id,vals);Object.assign(c,vals)});dessinerPile();toast(nomC(c)+' revient dans la pile')}catch{PILE.fait.push(d)}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pile]');if(!b||b.disabled)return;const a=b.dataset.pile;a==='annuler'?annulerPile():decider(a)});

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
  const vo=e.target.closest('[data-voir]');if(vo){pages.candidats.f=vo.dataset.voir}
  const g=e.target.closest('[data-go]');if(g){location.hash=g.dataset.go;return}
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

function ligneCand(c){const p=poste(c.poste_id);return `<button class="ligne" data-cand="${c.id}"><span class="av">${esc(initiales(nomC(c)))}</span><span class="t"><span class="n">${esc(nomC(c))}</span><span class="s">${esc([c.titre,p?clientCourt(p):''].filter(Boolean).join(' · '))||'&nbsp;'}</span></span>${A_TRAITER.includes(c.suivi)?tag(c.suivi,'warn'):tag(c.etape,coulEtape(c.etape))}</button>`}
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

// ---------- glisser une ligne pour la retirer de « qui attendent » ----------
let G=null;
document.addEventListener('touchstart',e=>{const l=e.target.closest('[data-glisse]');if(!l)return;G={l,x:e.touches[0].clientX,y:e.touches[0].clientY,dx:0,on:false}},{passive:true});
document.addEventListener('touchmove',e=>{if(!G)return;const dx=e.touches[0].clientX-G.x,dy=e.touches[0].clientY-G.y;
  if(!G.on){if(Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>8){G=null;return}if(Math.abs(dx)<10)return;G.on=true}
  G.dx=dx;G.l.style.transition='none';G.l.style.transform=`translateX(${dx}px)`;G.l.style.opacity=String(Math.max(.25,1-Math.abs(dx)/260))},{passive:true});
document.addEventListener('touchend',()=>{if(!G)return;const {l,dx,on}=G;G=null;if(!on)return;
  l.style.transition='transform .2s,opacity .2s';
  if(Math.abs(dx)<90){l.style.transform='';l.style.opacity='';return}
  l.style.transform=`translateX(${dx>0?'110%':'-110%'})`;l.style.opacity='0';l.dataset.glisse_fait='1';
  setTimeout(()=>retirerAttente(+l.dataset.glisse,l),200)});
document.addEventListener('click',e=>{const l=e.target.closest('[data-glisse_fait]');if(l){e.stopImmediatePropagation();e.preventDefault()}},true);
async function retirerAttente(id,l){
  const c=S.candidats.find(x=>x.id===id),avant=c.suivi??null;l.hidden=true;
  try{await changer('suivi',id,{suivi:'',avant},async()=>{await DB.maj('candidats',id,{suivi:''});c.suivi=''});
    toast(nomC(c)+' retiré de la liste',async()=>{try{await changer('suivi',id,{suivi:avant,avant:''},async()=>{await DB.maj('candidats',id,{suivi:avant});c.suivi=avant});afficher.garde=true;afficher()}catch{}})}
  catch{l.hidden=false;l.style.transform='';l.style.opacity='';delete l.dataset.glisse_fait}
}
document.addEventListener('click',e=>{if(e.target.id==='voirtout'){document.querySelectorAll('#attente [hidden]').forEach(x=>x.hidden=false);e.target.remove()}});

// ---------- le + : ajouter vite, d'où qu'on soit ----------
function feuillePlus(){
  const f=$('#feuille'),ps=postesOuverts();
  f.innerHTML=`<h3>Ajouter</h3><div class="choixplus">
    <button data-plus="tache">${ico('tache')}Une tâche</button>
    <button data-plus="note">${ico('note')}Une note sur un candidat</button>
    <button data-plus="rdv">${ico('cal')}Un entretien chez le client</button></div>
    <div id="pluscorps"></div><div class="actions"><button class="btn sec" data-act="fermer">Fermer</button></div>`;
  if(!f.open)f.showModal();
  f.onclick=e=>{const b=e.target.closest('[data-plus]');if(!b)return;const k=b.dataset.plus,c=$('#pluscorps');
    f.querySelectorAll('[data-plus]').forEach(x=>x.style.outline=x===b?'2px solid var(--accent)':'');
    if(k==='tache'){c.innerHTML=`<form id="fplus" style="margin-top:14px"><label>La tâche<input id="ptache" required placeholder="Rappeler le client DSV…"></label><button class="btn" style="width:100%">Ajouter la tâche</button></form>`;$('#ptache').focus();
      $('#fplus').onsubmit=async ev=>{ev.preventDefault();const texte=$('#ptache').value.trim();if(!texte)return;const tmp=-Date.now(),ligne={id:tmp,texte,fait:0,cree:local().slice(0,19).replace('T',' ')};
        try{await changer('todo_ajout',null,{tmp_id:tmp,texte},async()=>{await DB.ajout('todos',ligne);S.todos.push(ligne)});f.close();afficher.garde=true;afficher()}catch{}}}
    if(k==='note'){c.innerHTML=`<label style="margin-top:14px">Qui ?<input id="pqui" type="search" placeholder="Tape un nom" autocomplete="off"></label><div id="qres" class="liste"></div>`;$('#pqui').focus();
      $('#pqui').oninput=e2=>{const q=e2.target.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');$('#qres').innerHTML=q.length<2?'':S.candidats.filter(x=>nomC(x).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').includes(q)).slice(0,6).map(ligneCand).join('')}}
    if(k==='rdv'){c.innerHTML=`<h4>Pour quel poste ?</h4><div class="liste">${ps.map(p=>`<button class="ligne" data-rdv="${p.id}|"><span class="t"><span class="n">${esc(titreP(p))}</span><span class="s">${esc(clientCourt(p))}</span></span><span class="fl">›</span></button>`).join('')}</div>`}};
}
$('#plus').onclick=feuillePlus;

// ---------- navigation ----------
async function afficher(){
  const h=(location.hash||'#aujourdhui').slice(1),[nom,id]=h.split('/');
  const f=pages[nom]?nom:'aujourdhui';
  document.querySelectorAll('#bas a').forEach(a=>a.classList.toggle('on',a.dataset.p===({poste:'postes',c:'',candidats:'',e:'commercial',clients:'commercial'}[f]??f)));
  try{$('#vue').innerHTML=await pages[f](id)}catch(e){console.error(e);$('#vue').innerHTML='<p class="vide">Impossible de charger. Vérifie le réseau.</p>'}
  document.body.classList.toggle('accueil',f==='aujourdhui');majBadge();
  if(f==='sourcing')dessinerPile();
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
