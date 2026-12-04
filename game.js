/* French jury prototype. Fictional exhibit records and historical sources are labelled separately. */
(()=>{
  const $=id=>document.getElementById(id),panel=$('panel'),body=$('body');
  const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const btn=(id,label,cls='')=>'<button id="'+id+'" class="'+cls+'">'+label+'</button>';
  const on=(id,fn)=>{const e=$(id);if(e)e.onclick=fn;};
  let screen='',epoch=0,era=2046,solved=false,localPins=new Set(),awards=new Map();
  let draft='',lastReport=null,audit=null,lastVerdict=null,offer='',answer='',linkBusy=false,reserve=false;
  const names={negative:'La référence du négatif',ledger:'Le bordereau du moulage'};
  const pinFor=y=>y===2006?'negative':'ledger';
  const allPins=()=>TableLink.mode==='solo'?localPins:new Set(TableLink.pins.keys());
  function stats(){const points=[...awards.values()].reduce((a,b)=>a+b,0);$('xp').textContent=points+' XP';$('pinCount').textContent=allPins().size+'/2';}
  function award(key,value){if(!awards.has(key))awards.set(key,value);stats();}
  function view(key,tag,html){screen=key;epoch++;$('panelTag').textContent=tag;body.innerHTML=html;if(!panel.open)panel.showModal();panel.scrollTop=0;}
  function flash(message){$('notice').textContent=message;setTimeout(()=>{if($('notice').textContent===message)$('notice').textContent='';},3400);}
  function close(){panel.close();}
  on('close',close);panel.addEventListener('close',()=>{screen='';epoch++;});
  function brief(){
    view('brief','MISSION   /   VITRINE M-17',`<h2>Faut-il ouvrir la vitrine ?</h2>
    <p>Dans une heure, le musée présentera M-17 comme le moulage du premier pas humain sur Mars. Sa seule preuve visible est un tirage photographique. Vous pouvez autoriser l’ouverture, corriger le cartel ou suspendre l’attribution.</p>
    <div class="record"><b>2006 · Archives photographiques</b><p>Appariez un fragment à la planche-contact, puis identifiez ce que le tirage permet de dater.</p></div>
    <div class="record"><b>2046 · Régie des prêts</b><p>Suivez les identifiants de trois objets et retrouvez la rupture dans la chaîne de conservation.</p></div>
    <p>Avant l’ouverture, Vigie recueille votre déposition. Ce détective soupçonne les visiteurs d’être des IA : il faut défendre ce que vous avez réellement observé. Vous pouvez aussi déposer une réserve écrite.</p>
    <p class="fine">En solo ou sur un seul écran, jouez les deux rôles à tour de rôle. À distance, ouvrez « Coopération » pour relier les tiroirs de deux à quatre navigateurs.</p>
    <div class="row">${btn('goPast','Entrer en 2006','dark')}${btn('goFuture','Entrer en 2046')}${btn('goCoop','Relier les tiroirs')}</div>`);
    on('goPast',()=>arrive(2006));on('goFuture',()=>arrive(2046));on('goCoop',coop);
  }
  function arrive(y){era=y;close();if(!MuseumRoom.enter(y))evidence();}
  const inspected=new Set();
  function bench(){
    const past=era===2006;
    view('bench',past?'2006   /   TABLE LUMINEUSE':'2046   /   CHAÎNE DE CONSERVATION',past?`<h2>Retrouver le bon sens du tirage</h2>
      <p>Le scan reçu est rogné. Comparez la pointe de la semelle et la pierre claire au bord de la trace. Quelle épreuve conserve la même orientation ?</p>
      <div class="crop"><img src="footprint.jpg" alt="Fragment témoin. Pointe en haut, ombre vers le bas à droite."></div>
      <div class="film">${['miroir','original','inverse'].map((v,i)=>'<button id="plate'+i+'"><img class="'+v+'" src="footprint.jpg" alt="'+['Pointe en haut, ombre en bas à gauche','Pointe en haut, ombre en bas à droite','Pointe en bas, ombre en haut à gauche'][i]+'"><span>Épreuve '+['A','B','C'][i]+'</span></button>').join('')}</div>
      <p class="fine">Exercice de montage : les trois épreuves dérivent de la même photo historique. Une correspondance visuelle rétablit l’orientation ; la cote d’archive établit l’identité.</p>`:
      `<h2>Suivre le numéro, pas la caisse.</h2><p>Trois fiches partagent la caisse K-4. La régie prétend que la signature de réception valide tout son contenu. Remontez la piste jusqu’au prélèvement.</p>
      <div class="manifest"><b>Inventaire fictif · caisse K-4</b><p><strong>P-17</strong> · Tirage de comparaison. Cote photo AS11-40-5878. Départ et réception signés.</p><p><strong>M-71</strong> · Étalon de plâtre terrestre. Fabrication et réception signées.</p><p><strong>M-17</strong> · Moulage attribué à une expédition. Réception au musée signée. Aucun bordereau entre le site de prélèvement et le dépôt.</p></div>
      <label for="missingItem">Quel objet présente une rupture de traçabilité ?</label><select id="missingItem"><option value="">Choisir l’objet</option><option>P-17</option><option>M-17</option><option>M-71</option></select>
      <label for="missingStep">À quelle étape ?</label><select id="missingStep"><option value="">Choisir le trajet</option><option>Du dépôt au musée</option><option>Du prélèvement au dépôt</option><option>Du musée à la vitrine</option></select>
      <div class="row">${btn('checkFlow','Vérifier la chaîne','dark')}</div>`);
    body.insertAdjacentHTML('beforeend','<p id="benchMsg" role="status" class="feedback"></p>');
    function pass(){inspected.add(era);evidence();}
    if(past){for(let i=0;i<3;i++)on('plate'+i,()=>{if(i===1)pass();else $('benchMsg').textContent='Superposez mentalement la pointe et son ombre. Un reflet peut préserver les stries tout en inversant leur orientation.';});}
    else on('checkFlow',()=>{if($('missingItem').value==='M-17'&&$('missingStep').selectedIndex===2)pass();else $('benchMsg').textContent='Vérifiez les chiffres inversés. Une réception au musée ne documente pas le trajet précédent.';});
  }
  function evidence(){
    if(!inspected.has(era)){bench();return;}
    const past=era===2006;
    view('evidence',(past?'ARCHIVES 2006':'RÉGIE 2046')+'   /   PIÈCE À EXAMINER',
      past?`<h2>Le tirage sans cartel</h2><p>Une enveloppe porte la cote <b>AS11-40-5878</b>. Deux registres donnent des indications complémentaires.</p>
      <img class="thumb" src="footprint.jpg" alt="Empreinte de botte striée, photographiée dans un sol granuleux.">
      <div class="record"><b>Fiche photographique · source historique</b><p>Mission Apollo 11. Sol lunaire. Juillet 1969. Photographe crédité : Edwin « Buzz » Aldrin.</p>${source('photo')}</div>
      <div class="record"><b>Journal de prise de vue · source historique</b><p>Les vues 5877 et 5878 documentent une expérience sur la pénétration d’une botte dans le sol.</p>${source('sequence')}</div>
      <h3>Que peut-on transmettre à l’autre époque ?</h3>`:
      `<h2>Un transfert inachevé</h2><p>Le tiroir du régisseur contient un bordereau et la copie carbone d’une demande. Lisez les références de chaque objet.</p>
      <div class="record"><span class="mono">DOCUMENT DE JEU · FICTION / 2046</span><h3>Bordereau de prêt 46-11</h3><p><b>P-17</b> · Tirage de comparaison. Copie de la vue AS11-40-5878. Dossier complet et signé.</p><p><b>M-17</b> · Moulage attribué à l’expédition martienne. Réception signée ; transfert du prélèvement au dépôt sans pièce signée.</p></div>
      <div class="record"><b>Copie carbone · fiction</b><p>« Merci de joindre le relevé de prélèvement et la signature du dépositaire pour M-17. » Aucune réponse ne figure dans le dossier.</p></div><h3>Quelle conclusion résiste à l’examen ?</h3>`);
    const choices=past?['La photo suffit à dater le moulage.','Le cliché atteste une expérience lunaire.','Les stries prouvent que le moulage vient de Mars.']:['Le dossier complet concerne le tirage P-17.','Les deux objets ont le même numéro de transfert.','L’absence de signature prouve une contrefaçon.'];
    body.insertAdjacentHTML('beforeend',choices.map((s,i)=>btn('choice'+i,esc(s),'choice')).join('')+'<p id="cluefeedback" class="feedback" role="status"></p><div class="row">'+btn('otherEra','Changer d’époque')+btn('scanHere','Ouvrir le scanner')+'</div>');
    choices.forEach((_,i)=>on('choice'+i,()=>{
      if(i!==(past?1:0)){$('cluefeedback').textContent=past?'La cote identifie une image. Cherchez ce que documentent les deux vues successives.':'Relisez les préfixes P et M. Une lacune laisse une question ouverte.';return;}
      const id=pinFor(era);
      if(TableLink.mode!=='solo'&&!TableLink.pin(id)){$('cluefeedback').textContent='Les deux indices doivent venir de visiteurs différents. Demandez à un partenaire connecté de déposer celui-ci.';return;}
      localPins.add(id);award(id,15);$('cluefeedback').textContent='Indice déposé dans le tiroir de l’horloge. '+(allPins().size===2?'Les deux pièces sont réunies.':'L’autre époque peut maintenant le consulter.');
    }));
    on('otherEra',()=>arrive(past?2046:2006));on('scanHere',scanner);
  }
  function source(id){
    const r=Lab.refs.find(r=>r.id===id);return r?'<a class="source" href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">'+esc(r.name)+' ↗</a>':'';
  }
  function drawer(){
    const pins=allPins();
    view('drawer','TIROIR COMMUN   /   2006 ↔ 2046',`<h2>Ce qui traverse le temps</h2><p>Chaque époque possède une moitié du dossier.</p>
    ${['negative','ledger'].map((id,i)=>`<div class="record"><b>${i?'2046':'2006'} · ${pins.has(id)?names[id]:'Emplacement vide'}</b><p>${pins.has(id)?(i?'M-17 n’a pas de transfert signé. P-17 désigne le tirage de comparaison.':'AS11-40-5878 documente une empreinte de l’expérience lunaire d’Aldrin.'):'Examinez les pièces de cette époque et déposez votre déduction.'}</p></div>`).join('')}
    <div class="row">${btn('take06','Visiter 2006')}${btn('take46','Visiter 2046')}${btn('decision','Examiner le cartel','dark')}</div>`);
    on('take06',()=>arrive(2006));on('take46',()=>arrive(2046));on('decision',finale);
  }
  function score(r){
    const s=r.claims.filter(c=>c.state==='yes').length,x=r.claims.filter(c=>c.state==='no').length,n=r.claims.length,u=n-s-x;
    return {...r,s,x,u,n,lo:Math.round(100*s/n),hi:Math.round(100*(s+u)/n),
      label:x?(s?'Éléments contradictoires':'Information trompeuse'):u?(s?'Partiellement étayé':'Difficile à vérifier'):'Information étayée'};
  }
  function report(r){
    const label={yes:'Appui trouvé',no:'Contradiction',open:'À vérifier'};
    return `<div class="block"><span class="mono">BILAN DU DOSSIER</span><h3>${esc(r.label)}</h3><span class="score">${r.lo===r.hi?r.lo:r.lo+'–'+r.hi} %</span>
    <p>Part des affirmations qui pourraient être étayées par le dossier. ${r.s} étayée(s), ${r.x} contredite(s), ${r.u} en suspens.</p><p class="fine">Les affirmations en suspens comptent pour 0 à la borne basse et pour 1 à la borne haute. Cet intervalle décrit la couverture documentaire. Il ne mesure pas une probabilité de vérité.</p></div>
    <details><summary>Indices dans le texte collé</summary>${r.signals.map(s=>'<p class="fine">'+esc(s)+'</p>').join('')}<p class="fine">Ces indices orientent la lecture. Un lien ou une date n’ajoute aucun point de fiabilité.</p></details>
    ${r.claims.map(c=>{const ref=Lab.refs.find(v=>v.id===c.ref);return `<div class="record ${c.state==='no'?'bad':c.state==='open'?'unknown':''}"><span class="mono">${label[c.state].toUpperCase()}</span><h3>« ${esc(c.raw)} »</h3><p>${esc(c.why)}</p>${ref?'<p class="fine">'+esc(ref.note)+'</p>'+source(ref.id):''}</div>`;}).join('')}
    <p class="fine"><b>Ce qui reste incertain.</b> ${r.u?'Une pièce manquante ou une autre formulation peut changer le bilan.':'Une notice concordante peut être incomplète. Vérifiez aussi la provenance et la date du document entier.'} Fonds limité à cinq références. Mode : ${esc(r.mode)}.</p>`;
  }
  function scanner(){
    view('scan','STATION 01   /   INFO OU INTOX ?',`<h2>Le scanner de fiabilité</h2><p>Collez un texte, ou choisissez une pièce. Vérifiez quelles affirmations résistent à la comparaison avec les sources.</p>
    <div class="row">${Lab.examples.map((e,i)=>btn('sample'+i,esc(e.name))).join('')}</div>
    <label for="docText">Texte à expertiser</label><textarea id="docText" maxlength="5000" rows="4" placeholder="Collez ici le texte original…"></textarea>
    <div class="row">${btn('analyse','Analyser les affirmations','dark')}${btn('how','Voir la méthode')}</div><p id="scanMsg" role="status"></p><div id="result" tabindex="-1"></div>`);
    $('docText').value=draft;$('docText').oninput=()=>{draft=$('docText').value;lastReport=null;$('result').replaceChildren();$('scanMsg').textContent='';epoch++;$('analyse').disabled=false;};
    if(lastReport)$('result').innerHTML=report(lastReport);
    Lab.examples.forEach((e,i)=>on('sample'+i,()=>{$('docText').value=e.text;$('docText').oninput();$('docText').focus();}));
    on('how',method);on('analyse',async()=>{
      draft=$('docText').value.trim();const raw=Lab.analyse(draft);
      if(draft.length<12||!raw.n||raw.n>16||raw.claims.some(c=>c.raw.length>1200)){$('scanMsg').textContent='Entrez au moins 12 caractères et au plus 16 phrases courtes (1 200 caractères par phrase).';return;}
      const revision=++epoch;$('analyse').disabled=true;$('scanMsg').textContent='Comparaison avec les pièces du fonds…';
      raw.mode='index local TF-IDF et formulations documentées';
      if(location.protocol.startsWith('http')){
        try{
          const response=await fetch('/api/evidence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({claims:raw.claims.map(c=>c.raw)}),signal:AbortSignal.timeout(25000)});
          if(!response.ok)throw Error();
          const nli=await response.json();if(nli.length!==raw.n)throw Error();
          raw.mode='MiniLM multilingue local + index de références';
          nli.forEach((item,i)=>{
            const c=raw.claims[i];if(c.state!=='open')return;
            if(item.ref)c.ref=item.ref;
            if(item.state==='yes'||item.state==='no'){
              c.state=item.state;c.why=item.state==='yes'?'Le modèle propose un appui sémantique. Relisez le passage de référence pour vérifier ce rapprochement.':'Le modèle signale une incompatibilité de sens. Comparez les deux formulations avant de conclure.';
            }else if(item.ref)c.why='Le modèle a comparé les énoncés. Les indices restent trop faibles ou ambigus pour conclure.';
          });
        }catch{raw.mode+=' (moteur neuronal indisponible)';}
      }
      if(epoch!==revision||screen!=='scan')return;
      lastReport=score(raw);$('result').innerHTML=report(lastReport);$('analyse').disabled=false;$('scanMsg').textContent='Comparaison terminée.';$('result').focus();award('scanner',10);
    });
  }
  function method(){
    view('method','GUIDE DE VISITE   /   PRÉSENTATION AU JURY',`<h2>Comment mener l’enquête</h2>
    <p>Vérifiez le tirage de 2006 et le registre fictif de 2046. Versez vos deux conclusions au tiroir. Au dernier poste, décidez séparément ce que prouve la photo et ce que l’on sait du moulage.</p>
    <h3>1 · Fiabilité d’un texte</h3><p>Le scanner découpe le texte en phrases. Une recherche TF-IDF propose des documents proches. Les formulations identiques à des faits annotés reçoivent leur statut documenté. Sur le serveur local, MiniLM compare aussi le sens des autres phrases à de courts résumés sourcés.</p>
    <p>Le modèle propose appui, neutralité ou contradiction. Un appui doit dépasser 0,60 et un signal contradictoire 0,58 ; une source concurrente fortement discordante impose l’abstention. Ces seuils sont des choix de prototype. Les nombres du bilan comptent les phrases, avec un poids égal.</p>
    <p class="fine">Le modèle peut mal lire la négation, les dates, les citations ou les phrases à plusieurs idées. Une phrase étrangère au fonds reste ouverte. Les documents de fiction ne servent jamais de preuve historique. Aucune recherche générale sur le Web.</p>
    <h3>2 · Audition par Vigie</h3><p>Six réponses libres, saisies à la main, collées depuis une IA ou rédigées par notre agent local. Un petit classifieur naïf bayésien entraîné sur des exemples de dialogue repère des prises de position. Vigie réagit au doute, aux détails, aux révisions et aux répétitions, puis cite vos propres mots dans son verdict.</p>
    <p class="fine">Ce jeu d’attribution n’est pas un test d’identité validé. Sortir de l’audition est toujours possible. Une supposition erronée ne retire aucun point.</p>
    <h3>Parcours de démonstration</h3><p>Analysez successivement « Notice photographique », « Cartel de la vitrine » et « Témoignage du dépôt ». Essayez une reformulation de votre choix. Testez ensuite Vigie une fois en personne, puis avec l’agent répondant. Le score récompense les étapes une seule fois par visite.</p>
    <details><summary>Sources et crédits</summary><p>Photographie réelle : NASA / Edwin « Buzz » Aldrin. M-17, son prêt et l’exposition martienne sont inventés pour l’enquête.</p>${Lab.refs.map(r=>'<p>'+source(r.id)+'</p>').join('')}<p><a href="https://huggingface.co/MoritzLaurer/multilingual-MiniLMv2-L6-mnli-xnli" target="_blank" rel="noopener">Modèle MiniLM de Moritz Laurer ↗</a></p></details>
    <div class="row">${btn('tryScan','Essayer le scanner','dark')}${btn('tryChat','Rencontrer Vigie')}</div>`);
    on('tryScan',scanner);on('tryChat',interview);
  }
  function interview(){
    if(!audit&&!lastVerdict)audit={history:[],prompt:Lab.first,draft:''};
    if(lastVerdict&&!audit){verdict();return;}
    const h=audit.history;
    view('chat','STATION 02   /   CONTRÔLE DES VISITEURS',`<h2>Inspecteur Vigie</h2><p>Pour verser votre déposition au dossier M-17, défendez vos observations face à Vigie. Il vous soupçonne d’être une IA. Vous avez six réponses.</p>
    <div id="chatlog" role="log">${h.map((a,i)=>`<div class="bubble ai"><small>VIGIE · ${i+1}</small><p>${esc(a.question)}</p></div><div class="bubble me"><small>VISITEUR</small><p>${esc(a.text)}</p></div>`).join('')}
    <div class="bubble ai"><small>VIGIE · ${h.length+1} / 6</small><p>${esc(audit.prompt)}</p></div></div>
    <label for="reply">Votre déposition</label><textarea id="reply" rows="2" maxlength="900" placeholder="Répondez, collez le texte d’une IA, ou demandez une proposition…"></textarea>
    <div class="row">${btn('send','Envoyer la réponse','dark')}${btn('bot','Faire répondre l’IA')}${btn('quit','Quitter l’audition')}</div><p class="fine" id="chatMsg" role="status">L’agent propose une réponse modifiable. Vigie reçoit uniquement le texte envoyé.</p>`);
    $('reply').value=audit.draft||'';$('reply').oninput=()=>audit.draft=$('reply').value;$('chatlog').scrollTop=$('chatlog').scrollHeight;
    on('bot',()=>{$('reply').value=Lab.agent(audit.prompt);$('reply').oninput();$('reply').focus();});
    on('send',()=>{const s=$('reply').value.trim();if(!s){$('chatMsg').textContent='Vigie attend une réponse, même très courte.';return;}
      h.push({text:s,question:audit.prompt,intent:Lab.intent(s)});audit.draft='';
      if(h.length===6){lastVerdict={...Lab.verdict(h),history:[...h]};audit=null;award('audition',15);verdict();}else{audit.prompt=Lab.next(h);interview();$('reply').focus();}
    });
    on('quit',()=>{audit=null;lastVerdict=null;close();flash('Audition quittée. L’enquête reste ouverte.');});
  }
  function verdict(){
    const v=lastVerdict;
    view('verdict','STATION 02   /   VERDICT APRÈS SIX RÉPONSES',`<h2>${esc(v.headline)}</h2>
    ${v.reasons.map(r=>'<div class="record">'+esc(r)+'</div>').join('')}
    <p><b>Incertitude élevée.</b> Une IA peut citer un détail exact ou changer d’avis. Six réponses ne permettent pas d’établir l’identité d’un auteur.</p>
    <p class="status">Procès-verbal V-06 versé au dossier M-17.</p>
    <div class="row">${btn('retry','Rejouer l’audition')}${btn('toCase','Porter le dossier en commission','dark')}</div>`);
    on('retry',()=>{lastVerdict=null;interview();});on('toCase',finale);
  }
  function finale(){
    if(solved){ending();return;}
    const ready=allPins().size===2;
    view('final','STATION 03   /   COMMISSION D’OUVERTURE',`<h2>Signer le cartel</h2><p>La direction veut afficher « Première empreinte humaine sur Mars ». Quelle légende pouvez-vous défendre, et avec quelle preuve ?</p>
    <p class="status">Tiroir : ${allPins().size} / 2 indices · Scanner : ${awards.has('scanner')?'consulté':'à consulter'}</p>
    ${awards.has('audition')?'<div class="block"><b>Déposition V-06 reçue.</b> La commission juge votre preuve indépendamment du soupçon de Vigie.</div>':reserve?'<p class="status">Réserve écrite jointe au dossier.</p>':'<div class="record"><b>Déposition du témoin manquante</b><p>Répondez à Vigie ou déposez une réserve écrite en renonçant au témoignage oral.</p><div class="row">'+btn('summon','Passer devant Vigie')+btn('reserve','Déposer une réserve')+'</div></div>'}
    <form id="decisionForm"><fieldset><legend>1 · Décision</legend>
    ${['Certifier M-17 comme premier pas sur Mars.','Présenter le tirage lunaire et suspendre l’attribution de M-17.','Déclarer le moulage contrefait.'].map((s,i)=>'<label class="inline"><input type="radio" name="action" required value="'+i+'">'+s+'</label>').join('')}</fieldset>
    <fieldset><legend>2 · Justification décisive</legend>${['La forme de la semelle est reconnaissable.','Vigie a déclaré le visiteur humain.','La cote identifie la photo ; le transfert du moulage reste sans signature.'].map((s,i)=>'<label class="inline"><input type="radio" name="basis" required value="'+i+'">'+s+'</label>').join('')}</fieldset>
    <div class="row"><button class="dark" type="submit">Soumettre au musée</button></div></form><p id="finalMsg" class="feedback" role="status"></p>
    <div class="row">${btn('find','Voir les indices')}${btn('scanFinal','Expertiser un texte')}</div>`);
    $('decisionForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);
      if(!ready||!awards.has('scanner')){$('finalMsg').textContent='Réunissez les deux pièces dans le tiroir et utilisez le scanner avant de signer.';return;}
      if(!awards.has('audition')&&!reserve){$('finalMsg').textContent='La commission attend votre déposition ou une réserve écrite.';return;}
      if(f.get('action')!=='1'||f.get('basis')!=='2'){$('finalMsg').textContent='Objection du musée. Quel document relie physiquement M-17 à son lieu de prélèvement ? Une pièce absente ne démontre pas une fraude.';return;}
      if(TableLink.mode!=='solo'&&!TableLink.sign()){$('finalMsg').textContent='Reconnectez les deux visiteurs avant de cosigner.';return;}
      solved=true;MuseumRoom.release();era=2046;award('signature',25);ending();
    };on('find',drawer);on('scanFinal',scanner);on('summon',interview);on('reserve',()=>{
      view('reserve','COMMISSION   /   RÉSERVE ÉCRITE','<h2>Choisir la limite de votre témoignage</h2><p>Votre nom peut rester hors de l’audition. La commission a quand même besoin de savoir ce que votre observation ne permet pas de conclure.</p>'+btn('r0','Je garantis la provenance de tout objet présentant les mêmes stries.','choice')+btn('r1','Je peux identifier un cliché. Je ne peux pas attester le prélèvement du moulage.','choice')+'<p id="resMsg" class="feedback" role="status"></p>');
      on('r0',()=>$('resMsg').textContent='La ressemblance des stries ne reconstitue pas un transfert manquant.');on('r1',()=>{reserve=true;finale();});
    });
  }
  function ending(){view('end','VITRINE OUVERTE   /   DÉCISION CONSIGNÉE',`<h2>Le doute a sa place au musée.</h2><div class="record"><span class="mono">CARTEL RESTAURÉ · M-17 / P-17</span><h3>Une empreinte lunaire documentée. Un moulage en attente.</h3><p>La vue AS11-40-5878 documente l’expérience d’Aldrin sur le sol lunaire. La provenance martienne du moulage M-17 reste à établir.</p></div><p>Vous avez conservé le tirage, signalé la lacune et rendu au public une légende qu’il peut vérifier.</p>
    <p><b>Succès obtenu · Droit au doute</b></p><p>Votre score : ${[...awards.values()].reduce((a,b)=>a+b,0)} XP. Chaque indice personnel vaut 15 XP, le scanner 10 XP, l’audition complète 15 XP et le cartel 25 XP.</p><div class="row">${btn('endchat','Rencontrer Vigie')}${btn('endlook','Retour à la galerie','dark')}</div>`);on('endchat',interview);on('endlook',close);}
  function coop(){
    view('coop','COOPÉRATION   /   TIROIR PAIR À PAIR',`<h2>Relier les deux époques</h2><p>Partagez seulement les indices du tiroir. Choisissez votre époque séparément. Les textes du scanner et les dépositions restent sur votre appareil.</p>
    <p id="linkState" class="status"></p>
    <details open><summary>Créer une table · hôte</summary><p class="fine">Pour chaque invité, créez une invitation, envoyez le code et collez sa réponse ici. Trois invités maximum.</p>${btn('invite','Créer un code d’invitation')}
    <label for="offerOut">Invitation à transmettre</label><textarea readonly id="offerOut" class="code" rows="2"></textarea>
    <label for="answerIn">Réponse de l’invité</label><textarea id="answerIn" class="code" rows="2"></textarea>${btn('connect','Confirmer la liaison')}</details>
    <details><summary>Rejoindre une table · invité</summary><label for="offerIn">Invitation de l’hôte</label><textarea id="offerIn" class="code"></textarea>${btn('accept','Produire ma réponse')}
    <label for="answerOut">Réponse à renvoyer à l’hôte</label><textarea id="answerOut" class="code" readonly></textarea></details>
    <p class="fine">WebRTC utilise STUN. Ce prototype ne dispose pas de relais TURN ; certains réseaux exigent un relais. Sur un seul appareil, le changement d’époque permet de jouer les deux rôles.</p>
    <p id="peerMsg" role="status"></p><div class="row">${btn('leaveTable','Quitter la table')}${btn('pastTable','Jouer en 2006')}${btn('lateTable','Jouer en 2046')}</div>`);
    $('offerOut').value=offer;$('answerOut').value=answer;updateLink();
    const task=(id,fn)=>on(id,async()=>{if(linkBusy)return;linkBusy=true;const m=$('peerMsg'),wasSolo=TableLink.mode==='solo';m.textContent='Préparation de la liaison…';try{await fn();if(wasSolo&&TableLink.mode!=='solo')solved=TableLink.sealed;m.textContent='Étape terminée. Attendez la connexion avant de partager un indice.';}catch(e){m.textContent=e.message;}finally{linkBusy=false;updateLink();}});
    task('invite',async()=>{offer=await TableLink.invite();if($('offerOut'))$('offerOut').value=offer;});
    task('accept',async()=>{answer=await TableLink.accept($('offerIn').value);if($('answerOut'))$('answerOut').value=answer;});
    task('connect',async()=>{await TableLink.finish($('answerIn').value);offer='';if($('offerOut'))$('offerOut').value='';});
    on('leaveTable',()=>{TableLink.leave();offer=answer='';coop();});on('pastTable',()=>arrive(2006));on('lateTable',()=>arrive(2046));
  }
  function updateLink(){if($('linkState'))$('linkState').textContent=({solo:'Mode local',host:'Table hôte',guest:'Table invitée'})[TableLink.mode]+' · '+TableLink.count+' liaison(s) active(s)';}
  window.addEventListener('tablechange',()=>{updateLink();stats();if(TableLink.sealed&&!solved){solved=true;era=2046;MuseumRoom.release();award('signature',25);ending();return;}if(screen==='drawer')drawer();if(screen==='final'&&!solved)finale();});
  on('start',brief);on('walk',()=>arrive(era));on('leaveWalk',MuseumRoom.leave);on('inspectRoom',evidence);
  on('scanBtn',scanner);on('interviewBtn',interview);on('drawerBtn',drawer);on('finalBtn',finale);on('methodBtn',method);on('coopBtn',coop);stats();
})();
