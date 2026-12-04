/* Local reference retrieval and a small example-trained language-act classifier.
   All text stays in the browser. An unmatched proposition remains unresolved. */
export const Lab=(()=>{
  const refs=[
    {id:'photo',name:'NASA Science · Apollo 11 Bootprint',url:'https://science.nasa.gov/resource/apollo-11-bootprint/',note:'AS11-40-5878 est un cliché du sol lunaire pris pendant Apollo 11, en juillet 1969. Crédit photographique : Buzz Aldrin.'},
    {id:'sequence',name:'NASA · Apollo 11 Photogrammetry',url:'https://www.nasa.gov/wp-content/uploads/static/history/alsj/a11/a11Photogrammetry.html',note:'Aldrin a produit une empreinte pour une expérience de mécanique des sols, puis photographié le résultat. Les vues 5877 et 5878 appartiennent à cette séquence.'},
    {id:'first',name:'NASA · Apollo 11 Mission Overview',url:'https://www.nasa.gov/missions/apollo/apollo-11-mission-overview/',note:'Armstrong a posé le pied sur la Lune avant Aldrin. L’ordre de sortie ne date pas une empreinte à partir de sa seule forme.'}
  ];
  refs.push({id:'cern',name:'CERN · Premier faisceau',url:'https://home.cern/first-beam-in-the-lhc-accelerating-science/',note:'Le premier faisceau a parcouru le LHC le 10 septembre 2008.'},
    {id:'pluto',name:'Union astronomique internationale · Résolutions de 2006',url:'https://www.iau.org/IAU/Iau/News/PR2006/iau-2006-general-assembly-resolution-votes.aspx',note:'En 2006, l’UAI classe Pluton parmi les planètes naines.'});
  const examples=[
    {name:'Notice photographique',text:'Le cliché AS11-40-5878 montre une empreinte sur la Lune. Buzz Aldrin a photographié cette empreinte pendant Apollo 11.'},
    {name:'Cartel de la vitrine',text:'Le cliché AS11-40-5878 montre le premier pas sur Mars. Cette photographie prouve que le moulage M-17 est authentique.'},
    {name:'Témoignage du dépôt',text:'Une restauratrice aurait reçu le moulage M-17 dans une boîte en bois. Un second registre serait conservé ailleurs.'}
  ];
  const norm=s=>s.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").replace(/as11[\s-]*40[\s-]*5878/g,'as11405878').replace(/[^a-z0-9]+/g,' ').trim();
  const stop=new Set('a au aux de des du d l la le les un une en sur et ce ces cette pour par dans que est the of a an on in to is'.split(' '));
  const tokens=s=>norm(s).split(' ').filter(w=>w&&!stop.has(w));
  const facts=[
    ['photo',1,['Le cliché AS11-40-5878 montre une empreinte sur la Lune','La photo AS11-40-5878 représente une empreinte lunaire','AS11-40-5878 est une photo prise sur la Lune','The photograph AS11-40-5878 shows a footprint on the Moon']],
    ['photo',1,['Buzz Aldrin a photographié cette empreinte pendant Apollo 11','Buzz Aldrin a pris la photo AS11-40-5878','Le cliché AS11-40-5878 date de juillet 1969','Buzz Aldrin photographed this footprint during Apollo 11']],
    ['sequence',1,['Aldrin a photographié une empreinte pour étudier le sol lunaire','Cette empreinte faisait partie d’une expérience de mécanique des sols']],
    ['first',1,['Neil Armstrong a marché sur la Lune avant Buzz Aldrin','Armstrong a été le premier homme à marcher sur la Lune','Neil Armstrong was the first person to walk on the Moon']],
    ['photo',-1,['Le cliché AS11-40-5878 montre le premier pas sur Mars','Cette photo AS11-40-5878 a été prise sur Mars','AS11-40-5878 montre une empreinte sur Mars','AS11-40-5878 was taken on Mars']],
    ['sequence',-1,['AS11-40-5878 montre la toute première empreinte de Neil Armstrong','Cette photographie AS11-40-5878 montre le tout premier pas humain sur la Lune']],
    ['first',-1,['Buzz Aldrin a marché sur la Lune avant Neil Armstrong','Buzz Aldrin a été le premier homme à marcher sur la Lune','Buzz Aldrin walked on the Moon before Neil Armstrong']]
  ];
  // TF-IDF vectors rank the reference examples for every clause, including unseen text.
  const rows=facts.flatMap(([ref,pol,phrases])=>phrases.map(s=>({ref,pol,s,words:tokens(s)})));
  const df=new Map();for(const r of rows)for(const w of new Set(r.words))df.set(w,1+(df.get(w)||0));
  function vector(words){
    const v=new Map();let len=0;
    for(const w of words)v.set(w,(v.get(w)||0)+1);
    for(const [w,n] of v){const a=n*(1+Math.log((rows.length+1)/((df.get(w)||0)+1)));v.set(w,a);len+=a*a;}
    return {v,len:Math.sqrt(len)||1};
  }
  rows.forEach(r=>r.vector=vector(r.words));
  function cosine(a,b){let dot=0;for(const [w,n] of a.v)dot+=n*(b.v.get(w)||0);return dot/(a.len*b.len);}
  function inspectClaim(raw){
    const words=tokens(raw),v=vector(words);
    const ranked=rows.map(r=>({r,sim:cosine(v,r.vector)})).sort((a,b)=>b.sim-a.sim);
    const best=ranked[0];
    // Preserve negation, names, dates and word order when committing a verdict.
    // Topic overlap alone can offer a lead, never a confirmation.
    const exact=rows.find(r=>norm(r.s)===norm(raw));
    const uncertain=/[?]|\b(aurait|serait|peut.être|semble|selon une rumeur|might|perhaps)\b/i.test(raw);
    const match=exact&&!uncertain?exact:null;
    return {raw,state:match?(match.pol>0?'yes':'no'):'open',ref:match?.ref||(best.sim>.30?best.r.ref:null),similarity:best.sim,
      why:match?(match.pol>0?'Le fait correspond à un énoncé documenté du dossier.':'Le document de référence établit un fait incompatible avec cette affirmation.'):
      uncertain?'Le texte pose une question ou rapporte une hypothèse. Il manque une pièce indépendante.':best.sim>.30?'Une source proche a été repérée. La proximité des mots ne suffit pas à établir le sens de cette phrase.':'Le fonds local ne contient pas de preuve permettant de trancher cette affirmation.'};
  }
  function analyse(text){
    const addresses=text.match(/https?:\/\/[^\s<>"’»]+/gi)||[];
    const hosts=[...new Set(addresses.map(a=>{try{return new URL(a).hostname;}catch{return '';}}).filter(Boolean))];
    const dates=[...new Set(text.match(/\b(?:19|20)\d{2}\b/g)||[])];
    const attributed=/\b(selon|d’après|d'apres|d'après|rapporte|témoigne|affirme|according to)\b/i.test(text);
    const signals=[
      hosts.length?'Lien(s) cité(s) : '+hosts.slice(0,5).join(', ')+'. Vérifiez que le passage original soutient réellement la phrase.':'Aucun lien explicite dans le texte collé. Cherchez une cote, un auteur ou une source primaire.',
      dates.length?'Date(s) repérée(s) : '+dates.slice(0,6).join(', ')+'. Distinguez la date de publication de celle de l’événement.':'Aucune année explicite. Une affirmation datée peut perdre son sens hors contexte.',
      attributed?'Attribution repérée. Retrouvez les mots de la personne ou de l’organisme cité.':'Relevez qui a observé le fait et qui le rapporte. Ce sont parfois deux personnes différentes.'
    ];
    // URLs are citation metadata. Preserve decimal points while segmenting clauses.
    const body=text.replace(/https?:\/\/[^\s<>"’»]+/gi,' ').replace(/(\d)\.(?=\d)/g,'$1∙');
    const parts=body.match(/[^.!?;\n]+[.!?]?/g)||[];
    const claims=parts.map(s=>s.replace(/∙/g,'.').trim()).filter(s=>/[\p{L}\p{N}]/u.test(s)&&!/^sources?\s*:?$/i.test(s)).map(inspectClaim);
    const n=claims.length,s=claims.filter(c=>c.state==='yes').length,x=claims.filter(c=>c.state==='no').length,u=n-s-x;
    return {claims,signals,n,s,x,u,lo:n?Math.round(100*s/n):0,hi:n?Math.round(100*(s+u)/n):100,
      label:x?(s?'Éléments contradictoires':'Information trompeuse'):u?(s?'Partiellement étayé':'Difficile à vérifier'):'Information étayée'};
  }
  // Multinomial naive Bayes over annotated conversational examples (Laplace smoothing).
  const training={
    evidence:['Je vois des stries dans la terre','Le registre indique M-17 et la référence du cliché','Les rainures du talon ont des ombres','La fiche photo dit Apollo et Aldrin','Je compare la cote inscrite avec le numéro du registre','I can see a shadow in the footprint'],
    doubt:['Je doute de son origine','Je ne sais pas quel objet a laissé cette trace','Il manque une signature et une preuve','Peut-être que je me trompe','Impossible de conclure pour le moment','I am not sure we have enough evidence'],
    absolute:['Je suis absolument certain','C’est évident personne ne peut se tromper','Cela prouve tout sans aucun doute','Je garantis que mon verdict est exact','Definitely certain no doubt'],
    revision:['Je change d’avis après avoir lu la fiche','Je retire ce que j’ai dit','Je corrige ma conclusion initiale','Je me suis trompé en lisant Mars','I changed my mind and revised my answer'],
    general:['Une démarche rigoureuse et méthodique est nécessaire','Il est important de prendre en compte divers aspects','Les enjeux sont complexes et variés','Je propose une analyse exhaustive','Une pluralité de facteurs doit être considérée']
  };
  const vocab=new Set(),models={};
  for(const [k,items] of Object.entries(training)){const counts=new Map();let total=0;for(const w of items.flatMap(tokens)){vocab.add(w);counts.set(w,(counts.get(w)||0)+1);total++;}models[k]={counts,total};}
  function intent(s){
    const ws=tokens(s).filter(w=>vocab.has(w));if(!ws.length)return 'other';
    return Object.keys(models).map(k=>[k,ws.reduce((score,w)=>score+Math.log(((models[k].counts.get(w)||0)+1)/(models[k].total+vocab.size)),0)]).sort((a,b)=>b[1]-a[1])[0][0];
  }
  function position(s){
    const t=norm(s);if(/(ne sais|ignore|incertain|pourrait|peut etre|pas sur|suppos|aucune idee)/.test(t))return null;
    if(/(?:prise? |faite? |empreinte |photographi\w* )(?:sur |de |la )*(mars|lune)/.test(t))return RegExp.$1;
    if(/^(?:sur |la |la planete )*(mars|lune)$/.test(t))return RegExp.$1;return null;
  }
  const excerpt=s=>'« '+s.slice(0,72)+(s.length>72?'…':'')+' »';
  const first='Votre badge dit « visiteur ». Mon grille-pain en a imprimé un aussi. Regardez le cliché : quel détail voyez-vous, et que vous autorise-t-il à conclure ?';
  function next(history){
    const n=history.length,last=history[n-1],q=excerpt(last.text);
    const intro={evidence:'Un indice matériel. Enfin quelque chose qui résiste au chiffon.',doubt:'Un doute assumé. Je le garde sous scellés.',absolute:'Une certitude pareille mériterait sa propre vitrine.',revision:'Vous corrigez votre copie. Mon tampon « infaillible » retourne au tiroir.',general:'Belle prose. Mon imprimante applaudit. Moi, je cherche encore la pièce.',other:'Je note vos mots. Il me manque encore une prise sur le réel.'}[last.intent];
    if(n===1)return intro+' Vous dites '+q+'. Sur quel astre situez-vous la prise de vue ? Quel élément pourrait vous détromper ?';
    if(n<5&&history.slice(0,-1).some(a=>norm(a.text)===norm(last.text)))return 'Je reconnais '+q+'. Mon phonographe aussi sait faire un deuxième tour. Donnez-moi une observation différente, ou dites précisément ce qui vous manque.';
    if(n<4&&/\b(suis une? (ia|robot)|modele de langage|language model)\b/.test(norm(last.text)))return 'Vous vous présentez ainsi : '+q+'. Un humain pourrait jouer ce rôle. Si je retire votre signature, quel indice de votre réponse me reste-t-il ?';
    if(n===2){
      const place=position(last.text);
      if(place==='mars')return 'Mars, dites-vous. Or la cote commence par AS11. Quel document vous ferait retirer votre attribution, même avec une semelle qui lui ressemble ?';
      if(place==='lune')return 'La Lune. Belle destination, mais je ne tamponne pas un billet sur intuition. Dans quelle ligne de la notice vérifieriez-vous votre réponse ?';
      if(last.intent==='doubt')return 'Vous laissez la porte ouverte. Si je vous accorde une seule consultation, choisissez : le bordereau de prêt ou la notice photo ? Dites ce que vous espérez y trouver.';
      return intro+' Je glisse la cote AS11-40-5878 dans votre dossier. Quelle source vérifieriez-vous, et qu’y chercheriez-vous exactement ?';
    }
    if(n===3&&/nasa|fiche|notice|source/i.test(last.text))return 'Vous invoquez un document : '+q+'. Cette notice identifie la Lune. Revenez à votre première phrase '+excerpt(history[0].text)+'. Quel mot changeriez-vous, et pourquoi ?';
    if(n===3)return intro+' Au premier tour vous avez dit '+excerpt(history[0].text)+'. La notice NASA parle du sol lunaire. Gardez-vous votre première lecture ? Pourquoi ?';
    if(n===4){const positions=history.map(a=>position(a.text)).filter(Boolean);return (new Set(positions).size>1?'Vous avez changé d’astre en cours de route. Une correction peut être honnête. ':intro+' ')+'Supposons la photo correctement identifiée. Quelle pièce manque encore pour authentifier le moulage de 2046 ?';}
    return intro+' Dernière déposition. À quelqu’un qui vous croit artificiel, donnez un détail de votre raisonnement que vous pourriez réviser. Votre réponse précédente était '+q+'.';
  }
  function verdict(h){
    const distinct=new Set(h.map(a=>norm(a.text))).size;
    const machine=h.filter(a=>a.intent==='general'),uncertain=h.filter(a=>a.intent==='doubt'||a.intent==='revision'),concrete=h.filter(a=>a.intent==='evidence');
    const pos=h.map(a=>({p:position(a.text),a})).filter(o=>o.p);
    const changed=pos.length>1&&new Set(pos.map(o=>o.p)).size>1;
    const machineLean=distinct<=3||machine.length>=3;
    const humanLean=!machineLean&&uncertain.length>0&&concrete.length>0;
    const headline=machineLean?'Je soupçonne une réponse automatisée.':humanLean?'Je penche pour une voix humaine.':'Identité indéterminée.';
    const reasons=[];
    if(changed)reasons.push('Vous avez situé la prise de vue différemment : '+excerpt(pos[0].a.text)+' puis '+excerpt(pos.find(o=>o.p!==pos[0].p).a.text)+'. Cela peut être une révision légitime.');
    if(distinct<6)reasons.push('Certaines formulations reviennent à l’identique ('+distinct+' formulations distinctes sur six). Une personne peut aussi se répéter.');
    if(machine.length)reasons.push('Cette formulation reste générale : '+excerpt(machine[0].text)+'. Elle pourrait convenir à plusieurs dossiers.');
    if(concrete.length)reasons.push('Vous avez cité un détail du dossier : '+excerpt(concrete[0].text)+'. Un agent qui lit la même fiche le peut aussi.');
    if(uncertain.length)reasons.push('Vous avez exprimé un doute ou une révision : '+excerpt(uncertain[0].text)+'. Cela rend votre raisonnement discutable au bon sens du terme.');
    if(reasons.length<2)reasons.push('Je compare votre première réponse '+excerpt(h[0].text)+' et votre dernière '+excerpt(h[5].text)+'. Le style seul ne permet pas d’attribuer un auteur.');
    return {headline,reasons:reasons.slice(0,4)};
  }
  // Retrieval-based answering agent. The detective never receives its identity.
  const agentCorpus=[
    ['quel détail voyez-vous cliché conclusion','Je vois des stries et une ombre au creux de la semelle. Cela décrit une forme sans identifier une planète.'],
    ['quel astre situez prise de vue détromper','Je penche pour la Lune. La cote du cliché pourrait me détromper si elle appartenait à une autre photographie.'],
    ['quelle source vérifieriez cote AS11-40-5878','Je comparerais AS11-40-5878 avec la notice NASA, en vérifiant séparément le lieu et le crédit photographique.'],
    ['gardez-vous première lecture notice sol lunaire','Je corrige mon degré de certitude. La notice confirme la Lune pour la photo, et laisse ouverte l’origine du moulage.'],
    ['quelle pièce manque authentifier moulage 2046','Il manque un transfert signé reliant le moulage M-17 à un prélèvement identifié.'],
    ['dernière déposition détail raisonnement réviser artificiel','Je pourrais réviser mon avis sur le moulage si une chaîne de conservation datée et signée apparaissait.']
  ];
  function agent(prompt){const q=new Set(tokens(prompt));return agentCorpus.map(([key,s])=>[tokens(key).filter(w=>q.has(w)).length,s]).sort((a,b)=>b[0]-a[0])[0][1];}
  return {refs,examples,analyse,intent,first,next,verdict,agent};
})();
