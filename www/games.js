const Happy=(()=>{
  const root=document.querySelector('#party section'), E=PartyEngine;
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const btn=(label,action,style='')=>'<button class="'+style+'" data-do="'+action+'">'+label+'</button>';
  const back=btn('Accueil','home','link');
  const key='happy.games.v1';
  let summary={},shownAt,limit=0,duration=0,ticker=null,reading=false;
  const progress=n=>quiz()?'Question '+n+(limit?' / '+limit:''):'Manche '+n;
  let data,game,players,pack='all',bag=[],current,round,turn,room,poll,busy=false,generation=0;
  let custom=JSON.parse(localStorage.getItem(key)||'[]');
  function page(html,footer=back){
    clearInterval(ticker);ticker=null;
    root.innerHTML=html+'<p class="error" role="alert"></p>'+footer;
    root.parentElement.scrollTop=0;
  }
  function error(e){root.querySelector('.error').textContent=e.message}
  function home(){
    generation++;clearInterval(poll);poll=null;staged=null;room=null;showScreen('party');
    page('<h1>Happy <em>Games</em></h1><small>À quoi joue-t-on ?</small>'+
      btn('<b>◴</b><span>Happy Timer<small>Parcours solo et duels au chrono</small></span>','timer','tile')+
      btn('<b>?</b><span>Happy Quiz<small>Culture générale et famille « Trouve le… »</small></span>','quiz','tile gold')+
      btn('<b>A/B</b><span>Happy Dilemmes<small>Roues du hasard et votes secrets</small></span>','dilemma','tile pink')+
      btn('<b>±</b><span>Happy Paris<small>Accepte avant de voir la surprise</small></span>','bet','tile coral')+
      btn('<b>✦</b><span>Happy Fortune<small>Un destin à composer sur cet appareil</small></span>','adv:fortune','tile sky')+
      btn('<b>§</b><span>Happy Stories<small>Aventures à choix sur cet appareil</small></span>','adv:story','tile lilac')+
      btn('Rejoindre un salon','join')+'<div class="row">'+btn('Dilemmes et paris','edit')+btn('Atelier des aventures','adv:studio')+'</div>'+btn('Statistiques et mascotte','stats','link'),'');
  }
  const quiz=()=>game==='quiz';
  const heading=()=>'<h2>Happy '+(quiz()?'Quiz':game==='bet'?'Paris':'Dilemmes')+'</h2>';
  const nameField='<label>Ton pseudo<input id="nickname-party" maxlength="22" autocomplete="off"></label>'+nameTools('nickname-party');
  const val=id=>document.getElementById(id).value.trim();
  const themeOption=t=>'<option value="'+t.id+'">'+esc(t.label)+'</option>';
  function setup(){
    page(heading()+(quiz()? '<label>Thème du quiz<select id="pack"><option value="mix">Mix &amp; Match · tous les thèmes</option>'+
      E.themes.filter(t=>!t.family).map(themeOption).join('')+
      '<optgroup label="Famille · Trouve le…"><option value="find">Tous les « Trouve le… »</option>'+
      E.themes.filter(t=>t.family==='find').map(themeOption).join('')+'</optgroup>'+
      '</select></label><label>Durée de la partie<select id="length"><option value="10">10 questions</option><option value="0">Partie libre</option></select></label><label>Barème<select id="duration"><option value="0">Classique · 1 point par bonne réponse</option>'+
      E.durations.map(ms=>'<option value="'+ms+'">Contre-la-montre · '+ms/1000+' s</option>').join('')+
      '</select></label><small>Contre-la-montre · une bonne réponse rapporte les millisecondes restantes. Erreur ou délai dépassé = 0.</small>'  :
      (game==='bet'?'<small>Accepte ou refuse. La contrepartie commune ne sera dévoilée qu’après les votes.</small>':'<small>À deux, mesurez votre complicité. Dès trois votes, la majorité marque un point Mouton, la minorité un point Bizarre. Égalité sans point. Deux classements au bilan.</small>')+'<label>Modèle<select id="pack"><option value="all">Tous les modèles</option>'+
      decks().map((d,i)=>'<option value="'+i+'">'+esc(d.title)+'</option>').join('')+'</select></label>')+
      '<label>Sur cet appareil, un prénom par ligne<textarea rows="3" id="names" placeholder="Camille&#10;Alex"></textarea></label>'+nameTools('names')+
      btn('Jouer sur cet appareil','local','main')+'<small>Ou chacun sur son téléphone</small>'+nameField+btn('Créer un salon','create'));
  }
  function nextCard(){
    if(quiz()){
      if(!bag.length)bag=E.series(data,pack,limit);
      return bag.at(-1);
    }
    const list=decks();
    if(!bag.length) bag=E.shuffle(pack==='all'?list:[list[Number(pack)]]);
    const d=bag.at(-1);
    return E.roll(d);
  }
  function wheels(n,spins=[],moving=false){
    return '<div class="destiny">'+Array.from({length:n},(_,i)=>{
      const s=spins[i];
      return disk(s?.weights||Array(8).fill(1),moving?s?.index||0:0,moving);
    }).join('')+'</div>';
  }
  let staged=null;
  function stagedWheels(spin=-1){
    const deck=bag.at(-1);
    const blocks=deck.wheels.map((pool,i)=>{
      const s=staged.card.spins[i];
      const shown=staged.open.has(i);
      return '<div>'+disk(s.weights,shown?s.index:0,i===spin)+
        (shown?'<strong>'+ (i===spin?'…':esc(staged.card.values[i]))+'</strong>':btn('Tourner '+(i+1),'stage:'+i))+
        '<details><summary>Secteurs</summary>'+pool.map((x,j)=>'<small>'+(j+1)+' · '+esc(x.text)+'</small>').join('')+'</details></div>';
    });
    page('<h2>'+esc(deck.title)+'</h2><div class="destiny">'+blocks.join('')+'</div>'+
      (spin<0?btn(staged.open.size===blocks.length?'Passer au vote':'Lancer les roues restantes','play','main'):''),quit);
  }
  function ready(){
    staged=null;
    const list=decks();
    if(!quiz()&&!bag.length) bag=E.shuffle(pack==='all'?list:[list[Number(pack)]]);
    const upcoming=quiz()?nextCard():null;
    const d=quiz()?null:bag.at(-1), video=upcoming?.values.length, n=video?1:d?.wheels.length||0;
    page(heading()+'<small>'+progress(round+1)+'</small>'+(upcoming?'<h2>'+esc(upcoming.topic)+'</h2>'+(video?wheels(1,upcoming.spins):''):d?'<h2>'+esc(d.title)+'</h2>'+wheels(n,d.wheels.map(p=>({weights:p.map(x=>x.weight)}))):'')+
      btn(video?'Tourner la roue':n?'Lancer les roues':'Afficher la question','play','main')+
      (d&&n>1?btn('Tourner une par une','stage:menu'):''),quit);
  }
  const quit=btn('Quitter la partie','leave','link');
  function vote(){
    page('<small>'+progress(round)+(quiz()?' · '+esc(current.topic):'')+' · '+(room?'Vote secret':esc(players[turn].name))+'</small><h2>'+esc(current.question)+'</h2>'+
      (duration?'<div class="countdown"><output></output><progress max="'+duration+'" value="'+duration+'"></progress></div>':'')+
      current.options.map((o,i)=>btn(esc(o),'v'+i,'choice '+(i%2?'pink':''))).join(''),quit);
    shownAt=performance.now();
    if(duration){
      const label=root.querySelector('output'),bar=root.querySelector('progress');
      function tick(){
        const left=Math.max(0,duration-Math.round(performance.now()-shownAt));
        label.textContent=(left/1000).toFixed(3).replace('.',',')+' s';
        bar.value=left;
        if(!left&&!busy){
          clearInterval(ticker);ticker=null;
          dispatch('timeout');
        }
      }
      ticker=setInterval(tick,32);
      tick();
    }
  }
  function highlights(records){
    const categories=[
      ['agreement','Le plus grand accord','Aucun choix ne se détache.'],
      ['split','La plus divisive','Aucun vote partagé.'],
      ['slow','La plus prise de tête','Pas assez de réponses chronométrées.']
    ];
    return '<h2>Les temps forts</h2>'+categories.map(([key,title,empty])=>{
      if(players.length===1&&key!=='slow')return '';
      const card=records[key];
      if(!card)return '<small>'+title+' · '+empty+'</small>';
      const label=key==='slow'?(card.score/1000).toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1})+' s en moyenne':
        key==='agreement'?Math.round(card.score*100)+' % d’accord':
        card.counts.map(c=>Math.round(c*100/card.n)).join(' / ')+' %';
      return '<article class="highlight"><small>'+title+' · Manche '+card.round+'</small><strong>'+label+
        '</strong><p>'+esc(card.question)+'</p>'+card.options.map((o,i)=>
          '<div><span>'+esc(o)+'</span><b>'+card.counts[i]+' / '+card.n+'</b></div>').join('')+
        (card.ties>1?'<small>'+card.ties+' manches ex æquo · première affichée</small>':'')+'</article>';
    }).join('');
  }
  function ranking(){
    return players.slice().sort((a,b)=>b.score-a.score).map(p=>esc(p.name)+' · '+p.score+' pt'+
      (duration?' <small>'+(p.vote===-1?'Temps écoulé · ':'')+'+'+(p.gain||0)+' pt sur cette question</small>':'')).join('<br>');
  }
  function finish(){
    let body='';
    if(quiz()) body=ranking();
    else if(players.length===2){
      const {played=0,agree=0}=players[0];
      body=played?'<h1>'+Math.round(100*agree/played)+' %</h1> de complicité · '+agree+' accords sur '+played:'Aucun vote commun';
    }else if(players.length>2){
      for(const [field,title] of [['sheep','Mouton'],['odd','Bizarre']]){
        const ordered=players.slice().sort((a,b)=>(b[field]||0)-(a[field]||0));
        const max=ordered[0][field]||0;
        body+='<div class="choice '+(field==='odd'?'pink':'')+'"><strong>'+title+'</strong><br>'+
          (max?ordered.map(p=>'<small>'+(p[field]===max?'★ ':'')+esc(p.name)+' · '+(p[field]||0)+'</small>').join(''):'Aucun point')+'</div>';
      }
    }else body='Partie solo terminée';
    const last=quiz()&&limit===round?'<article class="highlight"><small>Dernière question</small>'+esc(current.question)+'<strong>Bonne réponse · '+esc(current.options[current.answer])+'</strong></article>':'';
    page('<h2>Bilan · '+round+(quiz()?' questions':' manche(s)')+'</h2>'+body+last+highlights(room?room.summary:summary),btn('Accueil','leave','link'));
  }
  async function result(){
    if(current.secret&&current.reveal&&motion()){
      page('<h2>La contrepartie</h2>'+disk(current.reveal.weights,current.reveal.index,true),'');
      await wait(1600);
    }
    if(!counted){record(quiz()?'Questions jouées':'Dilemmes joués');counted=true}
    if(!room)E.review(summary,round,current,players);
    if(quiz()&&round===limit)return finish();
    const counts=quiz()?null:(room?room.counts:E.award(players));
    const total=counts?counts[0]+counts[1]:players.filter(p=>p.vote>=0&&p.vote!=null).length;
    page('<small>'+progress(round)+' · '+total+' vote(s)</small><h2>'+esc(current.question)+'</h2>'+
      current.options.map((o,i)=>{
        const group=players.filter(p=>p.vote===i);
        return '<div class="choice '+(i%2?'pink':'')+'"><strong>'+esc(o)+'</strong><small>'+
          (quiz()?(i===current.answer?'Bonne réponse · ':'')+group.map(p=>esc(p.name)).join(', '):
          (total?Math.round(counts[i]*100/total)+' % · ':'')+counts[i]+' vote(s)')+'</small></div>';
      }).join('')+(quiz()?ranking():'')+
      (current.secret?'<article class="highlight"><small>Pour ceux qui ont accepté</small><strong>'+esc(current.secret)+'</strong></article>':'')+
      (counts?sheep(verdict(counts)):'')+
      (counts&&players.length>2?(total<3?'Moins de trois votes · aucun point':counts[0]===counts[1]?'Égalité · aucun point':'Majorité +1 Mouton · minorité +1 Bizarre'):'')+
      (!room||room.host?btn('Manche suivante','next','main')+btn('Terminer et voir le bilan','finish'):'En attente de la prochaine manche…'),quit);
  }
  async function api(action,extra={}){
    const res=await fetch('./room',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,code:room?.code,token:room?.token,round,...extra})}).catch(()=>null);
    if(!res||!res.headers.get('content-type')?.includes('application/json'))
      throw Error('Sur le PC, lance Happy-Games.cmd avec Node.js, puis ouvre l’adresse Wi-Fi affichée dans le navigateur de chaque joueur.');
    const r=await res.json();if(r.error) throw Error(r.error);return r;
  }
  async function sync(action,extra){
    const g=generation,previous=room,r=await api(action,extra);
    if(g!==generation||(action==='read'&&(busy||room!==previous)))return;
    const same=room?.round===r.round&&room?.phase===r.phase;
    if(same&&JSON.stringify(room)===JSON.stringify(r)){error(Error(''));return}
    const wasVoted=room?.voted;
    if(round!==r.round)counted=false;
    room=r;duration=r.duration;limit=r.limit;round=r.round;players=r.players;game=r.bet?'bet':r.game;current=r.card;
    if(!poll)poll=setInterval(async()=>{
      if(busy||reading||!room)return;
      reading=true;try{await sync('read')}catch(e){error(e)}finally{reading=false}
    },1500);
    if(r.phase==='finished'&&!counted&&quiz()){record('Questions jouées');counted=true}
    if(r.phase==='finished'){clearInterval(poll);poll=null;finish();}
    else if(r.phase==='lobby'){
      page(heading()+'<small>Code du salon</small><strong class="code">'+r.code+'</strong><small>Sur le même Wi-Fi, ouvrez ce lien</small><input readonly value="'+esc(location.origin+location.pathname+'#'+r.code)+'" onclick="this.select()">'+
        players.map(p=>esc(p.name)).join(' · ')+(r.host?btn('Commencer','start','main'):'En attente du lancement…'),quit);
    }else if(r.phase==='ready'){
      if(r.host)ready();else page('Le premier tirage arrive…',quit);
    }else if(r.phase==='result'){
      if(action==='read')busy=true;
      try{await result()}finally{if(action==='read')busy=false}
    }
    else if(r.voted){
      page('<h2>Vote enregistré</h2>'+players.filter(p=>p.voted).length+' / '+players.length+' votes'+
        (r.host?btn('Clore le vote maintenant','reveal'):'En attente des autres joueurs…'),quit);
    }else if(!same||wasVoted){
      if(action==='read')busy=true;
      try{await animate()}finally{if(action==='read')busy=false}
    }
  }
  async function animate(){
    if(current.values.length&&!(staged&&(!room||room.host))){
      page('<h2>'+esc(current.title)+'</h2>'+wheels(current.values.length,current.spins,true),'');
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
        const slots=document.createElement('div');
        root.append(slots);
        await wait(1550);
        for(const value of current.values){
          const line=document.createElement('strong');
          const spin=current.spins?.[slots.querySelectorAll('strong').length];
          line.textContent=(spin?'N° '+(spin.index+1)+' · ':'')+value;
          slots.append(line,document.createElement('br'));
          await new Promise(resolve=>setTimeout(resolve,300));
        }
        await new Promise(resolve=>setTimeout(resolve,550));
      }
    }
    vote();
  }
  function editor(){
    page('<h2>Dilemmes et paris</h2><small>Ajouter des contreparties classe le modèle dans Happy Paris. Le choix A correspond à l’acceptation.</small>'+custom.map((d,i)=>btn(esc(d.title),'edit'+i)).join('')+
      btn('Nouveau modèle','new','main')+
      '<label>Pack à partager en JSON<textarea id="json" rows="4">'+esc(JSON.stringify({version:1,decks:custom}))+'</textarea></label>'+
      btn('Sélectionner pour copier','copy')+btn('Importer le texte et ajouter les modèles','import'));
  }
  function form(i){
    const d=custom[i]||{title:'',question:'Tu préfères…',options:['{0} avec {1}','{2} avec {3}'],wheels:[]};
    page('<h2>Créer un dilemme</h2>'+[d.title,d.question,...d.options].map((x,j)=>'<label>'+['Titre','Question','Choix A','Choix B'][j]+'<input id="f'+j+'" maxlength="200" value="'+esc(x)+'"></label>').join('')+
      '<small>Place {0} à {3} dans tes textes. Remplis les roues dans l’ordre, une idée par ligne. Ajoute |3 pour tripler son poids. Laisse tout vide pour un dilemme fixe.</small>'+
      [0,1,2,3].map(j=>'<label>Roue {'+j+'}<textarea id="w'+j+'" placeholder="Un dragon&#10;Un lama|3">'+esc((d.wheels[j]||[]).map(x=>x.text+'|'+x.weight).join('\n'))+'</textarea></label>').join('')+
      '<label>Contreparties cachées après le vote (facultatif)<textarea id="secret" placeholder="Une conséquence par ligne">'+esc((d.secret||[]).map(x=>x.text+'|'+x.weight).join('\n'))+'</textarea></label>'+
      btn('Enregistrer','save'+i,'main')+(custom[i]?btn('Supprimer','del'+i):''),btn('Annuler','edit'));
  }
  function save(list){
    list.forEach(E.validate);localStorage.setItem(key,JSON.stringify(list));custom=list;editor();
  }
  // Shared names, local progress and story workshop
  const statsKey='happy.stats.1', adventureKey='happy.scenarios.1';
  let stats=JSON.parse(localStorage.getItem(statsKey)||'{}');
  let library=[],mine=JSON.parse(localStorage.getItem(adventureKey)||'[]');
  let active,partyIndex,state,draft,draftIndex,nicks=[],counted=false;
  function nameTools(target){return '<div id="nick-'+target+'">'+btn('Proposer trois surnoms','nick:'+target,'link')+'</div>';}
  function nickname(action){
    const [,target,index]=action.split(':');
    const field=document.getElementById(target);
    const used=target==='names'?field.value.trim().split('\n').map(s=>s.trim()).filter(Boolean):[];
    if(index!==undefined)field.value=[...used,nicks[+index]].join('\n');
    nicks=E.suggestions(makeNickname,field.value.split('\n'));
    document.getElementById('nick-'+target).innerHTML='<div class="row">'+nicks.map((s,i)=>btn(esc(s),'nick:'+target+':'+i)).join('')+'</div>'+btn('Autres surnoms','nick:'+target,'link');
  }
  function record(type,n=1){
    stats[type]=(stats[type]||0)+n;
    try{localStorage.setItem(statsKey,JSON.stringify(stats))}catch{}
  }
  function history(){
    page('<h2>Sur cet appareil</h2>'+['Questions jouées','Dilemmes joués','Destins tirés','Histoires terminées'].map(k=>'<div class="highlight">'+k+'<strong>'+(stats[k]||0)+'</strong></div>').join('')+
      '<label>Nom du mouton<input id="wool" maxlength="24" value="'+esc(stats.wool||'Mérinos')+'"></label>'+btn('Enregistrer','wool','main')+btn('Effacer les compteurs','resetStats','link'));
  }
  function sheep(line){
    return '<aside class="sheep"><i aria-hidden="true"></i><div><b>'+esc(stats.wool||'Mérinos')+'</b><br>'+esc(line)+'</div></aside>';
  }
  function verdict(counts){
    const n=counts[0]+counts[1];
    if(n<2)return 'Je garde ça entre nous.';
    if(counts[0]===counts[1])return 'Deux camps, zéro compromis. Qui coupe la dernière part ?';
    if(!Math.min(...counts))return 'Un seul troupeau, une seule pensée. Ça me parle.';
    return Math.min(...counts)===1?'Un seul électron libre. Je surveille la clôture.':'La majorité a parlé. La minorité prépare son plaidoyer.';
  }
  const decks=()=>game==='bet'?bets.concat(custom.filter(x=>x.secret)):data.decks.concat(custom.filter(x=>!x.secret));
  const bets=[
    ['Pouvoir sous contrat','Accepterais-tu ce pouvoir avec une contrepartie inconnue ?','pouvoirs',['Tu dois annoncer chaque utilisation au mégaphone.','Une fanfare invisible joue pendant dix minutes.','Ton double maléfique choisit ta coiffure.','Tu apparais dans les toilettes publiques les plus proches.']],
    ['Le prix du rêve','Acceptes-tu cette récompense sans connaître le gage ?','prix',['Tu dois porter des palmes à chaque réunion pendant un an.','Tous tes messages sont signés « Votre altesse ».','Ta sonnerie devient un cri de paon à vie.','Une fois par mois, tu dois organiser un bal pour pigeons.']],
    ['Un billet pour deux','Tu pars avec un inconnu. Acceptes-tu cette aventure ?','aventures',['Ton guide est un GPS de 1997.','Ton binôme est un mime qui refuse de sortir de son rôle.','Ton partenaire a vendu vos bagages pour acheter des bonbons.']]
  ];
  function disk(weights,index,spin){
    const {slices,rotation}=E.geometry(weights,index);
    const colors=['#ff9daf','#ffda76','#71efce','#a995ff','#ff9971'];
    const stops=slices.map((s,i)=>colors[i%5]+' '+s.start+'deg '+s.end+'deg').join(',');
    const labels=slices.map((s,i)=>s.end-s.start>=15?'<span style="transform:rotate('+s.mid+'deg)">'+(i+1)+'</span>':'').join('');
    return '<div class="wheel"><div class="dial '+(spin?'turn':'')+'" style="--end:'+rotation+'deg;background:conic-gradient('+stops+')">'+labels+'</div></div>';
  }
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const motion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function choices(arr,v){return arr.map((label,i)=>'<option value="'+i+'" '+(v===i?'selected':'')+'>'+esc(label)+'</option>').join('')}
  const allPacks=()=>library.concat(mine);
  function openAdventure(kind){
    game=kind;
    page('<h2>Happy '+(kind==='story'?'Stories':'Fortune')+'</h2><label>Pack<select id="scenario">'+allPacks().map((p,i)=>p.kind===kind?'<option value="'+i+'">'+esc(p.title)+'</option>':'').join('')+'</select></label>'+
      '<label>À tour de rôle sur cet appareil<textarea id="names" rows="2" placeholder="Un prénom par ligne"></textarea></label>'+nameTools('names')+btn('Commencer','adv:start','main')+btn('Atelier des packs','adv:studio'));
  }
  function names(){
    const a=val('names').split('\n').map(s=>s.trim().slice(0,22)).filter(Boolean);
    if(new Set(a.map(s=>s.toLowerCase())).size!==a.length)throw Error('Choisis des surnoms différents.');
    return (a.length?a:['Solo']).map(name=>({name,score:0}));
  }
  function resetAdventure(){
    state={at:0,values:active.pools.map(()=>null),score:0};
    fortune();
  }
  function fortune(spinning=[]){
    const done=state.values.every(x=>x!==null);
    const who=players[partyIndex];
    page('<small>'+esc(who.name)+' · '+(partyIndex+1)+' / '+players.length+'</small><h2>'+esc(active.title)+'</h2><div class="destiny">'+active.pools.map((p,i)=>{
      const v=state.values[i],idx=p.items.indexOf(v);
      return '<div><b>'+esc(p.label)+'</b>'+disk(p.items.map(()=>1),Math.max(0,idx),spinning.includes(i))+
        (v===null?btn('Tourner','adv:spin:'+i):'<strong>'+esc(spinning.includes(i)?'…':(idx+1)+' · '+v)+'</strong>')+
        '<details><summary>Secteurs</summary>'+p.items.map((s,j)=>'<small>'+(j+1)+' · '+esc(s)+'</small>').join('')+'</details></div>';
    }).join('')+'</div>'+(spinning.length?'':done?btn(game==='story'?'Entrer dans l’histoire':'Valider ce destin','adv:go','main'):btn('Tourner les roues restantes','adv:spin:all','main')));
  }
  function scenePage(){
    const node=E.scene(active,state);
    page('<small>'+esc(players[partyIndex].name)+' · '+state.score+' pt</small><h2>'+esc(active.title)+'</h2>'+
      '<article class="highlight">'+esc(node.text)+'</article>'+
      (node.choices.length?node.choices.map((c,i)=>btn(esc(c.label),'adv:choice:'+i,'choice '+(i%2?'pink':''))).join(''):btn('Terminer cette histoire','adv:end','main')));
  }
  function endAdventure(){
    const player=players[partyIndex];
    player.score=state.score;
    player.outcome=game==='story'?E.scene(active,state).text:state.values.join(' · ');
    record(game==='story'?'Histoires terminées':'Destins tirés');
    if(++partyIndex<players.length)return page('<h2>Au tour de '+esc(players[partyIndex].name)+'</h2>'+btn('À moi de jouer','adv:again','main'));
    page('<h2>'+esc(active.title)+'</h2>'+players.slice().sort((a,b)=>b.score-a.score).map(p=>'<article class="highlight"><strong>'+esc(p.name)+(game==='story'?' · '+p.score+' pt':'')+'</strong>'+esc(p.outcome)+'</article>').join('')+btn('Rejouer','adv:replay','main'));
  }
  function studio(){
    page('<h2>Atelier des aventures</h2>'+btn('Créer une histoire','adv:new:story','main')+btn('Créer une fortune','adv:new:fortune')+
      '<small>Modifier un modèle fourni crée une copie.</small>'+allPacks().map((p,i)=>btn(esc(p.title)+(i<library.length?' · modèle':''),'adv:edit:'+i)).join('')+
      '<label>Mes packs à partager<textarea rows="4" id="exchange">'+esc(JSON.stringify({version:1,packs:mine}))+'</textarea></label>'+btn('Sélectionner le texte','adv:select')+btn('Importer les packs','adv:import'));
  }
  function readDraft(){
    draft.title=val('title');
    draft.pools.forEach((p,i)=>{
      p.label=val('label'+i);
      p.items=val('items'+i).split('\n').map(x=>x.trim()).filter(Boolean);
    });
    draft.nodes?.forEach((n,i)=>{
      n.text=val('text'+i);
      n.choices.forEach((c,j)=>{
        const id=i+'-'+j;
        c.label=val('option'+id);c.points=Number(val('points'+id));c.to=Number(val('to'+id));
        const when=Number(val('condition'+id));
        if(when===0)delete c.when;else c.when=when-1;
      });
    });
  }
  function workshop(){
    const input=(id,label,v)=>'<label>'+label+'<input maxlength="350" id="'+id+'" value="'+esc(v)+'"></label>';
    page('<h2>Atelier · '+(draft.kind==='story'?'Stories':'Fortune')+'</h2>'+input('title','Titre',draft.title)+
      draft.pools.map((p,i)=>'<article class="highlight">'+input('label'+i,'Roue {'+i+'}',p.label)+'<label>Une valeur par ligne<textarea rows="3" id="items'+i+'">'+esc(p.items.join('\n'))+'</textarea></label></article>').join('')+
      '<div class="row">'+(draft.pools.length<4?btn('Ajouter une roue','adv:pool'):'')+(draft.pools.length>1?btn('Retirer la dernière','adv:unpool'):'')+'</div>'+
      (draft.nodes?'<small>Insère les tirages avec {0}, {1}… Une scène sans choix est une fin. Ajoute les scènes avant de relier les choix.</small>'+draft.nodes.map((n,i)=>
        '<article class="highlight"><label>Scène '+(i+1)+'<textarea rows="3" id="text'+i+'">'+esc(n.text)+'</textarea></label>'+
        n.choices.map((c,j)=>{
          const id=i+'-'+j;
          return input('option'+id,'Choix '+(j+1),c.label)+'<label>Destination<select id="to'+id+'">'+draft.nodes.map((_,k)=>k>i?'<option value="'+k+'" '+(k===c.to?'selected':'')+'>Scène '+(k+1)+'</option>':'').join('')+'</select></label>'+
            input('points'+id,'Points de −100 à 100',c.points)+'<label>Condition sur la première roue<select id="condition'+id+'">'+choices(['Toujours',...draft.pools[0].items],(c.when??-1)+1)+'</select></label>'+btn('Retirer ce choix','adv:remove:'+i+':'+j,'link');
        }).join('')+(i<draft.nodes.length-1&&n.choices.length<4?btn('Ajouter un choix','adv:add:'+i):'')+'</article>').join('')+
        btn('Ajouter une scène','adv:node')+(draft.nodes.length>2?btn('Retirer la dernière scène','adv:unnode'):''):'')+
      btn('Actualiser l’aperçu','adv:preview')+'<div id="preview"></div>'+btn('Enregistrer le pack','adv:save','main')+(draftIndex<mine.length?btn('Supprimer ce pack','adv:delete'):''),
      btn('Retour à l’atelier','adv:studio','link'));
  }
  function persistPacks(list){
    list.forEach(E.validateAdventure);
    localStorage.setItem(adventureKey,JSON.stringify(list));mine=list;studio();
  }
  async function adventure(action){
    if(!library.length){
      const builtins=await (await fetch('packs/adventures.json')).json();
      library=builtins.map(E.validateAdventure);
    }
    const [,op,x,y]=action.split(':'),i=Number(x);
    switch(op){
      case 'fortune':case 'story':return openAdventure(op);
      case 'start':active=allPacks()[+val('scenario')];players=names();partyIndex=0;return resetAdventure();
      case 'again':return resetAdventure();
      case 'replay':return openAdventure(game);
      case 'spin':{
        const indices=[];
        state.values.forEach((v,j)=>{
          if(v===null&&(x==='all'||i===j)){
            indices.push(j);state.values[j]=E.shuffle(active.pools[j].items)[0];
          }
        });
        if(motion()){fortune(indices);await wait(1650)}
        return fortune();
      }
      case 'go':return game==='story'?scenePage():endAdventure();
      case 'choice':{
        const c=E.scene(active,state).choices[i];
        state.score+=c.points;state.at=c.to;return scenePage();
      }
      case 'end':return endAdventure();
      case 'studio':return studio();
      case 'select':return document.getElementById('exchange').select();
      case 'import':{
        const pack=JSON.parse(val('exchange'));
        if(pack?.version!==1||!Array.isArray(pack.packs)||pack.packs.length>50)throw Error('Pack invalide');
        return persistPacks(mine.concat(pack.packs));
      }
      case 'new':
        draftIndex=mine.length;
        draft={title:'',kind:x,pools:[{label:'Objet',items:['une clé','un chapeau']}]};
        if(x==='story')draft.nodes=[{text:'Tu trouves {0}.',choices:[{label:'Continuer',to:1,points:1}]},{text:'Fin',choices:[]}];
        return workshop();
      case 'edit':
        draftIndex=i<library.length?mine.length:i-library.length;
        draft=JSON.parse(JSON.stringify(allPacks()[i]));
        if(i<library.length)draft.title+=' (copie)';
        return workshop();
      case 'delete':if(confirm('Supprimer ce pack ?'))persistPacks(mine.filter((_,k)=>k!==draftIndex));return;
    }
    readDraft();
    const scroll=root.parentElement.scrollTop;
    switch(op){
      case 'save':{const list=mine.slice();list[draftIndex]=draft;return persistPacks(list)}
      case 'preview':{
        workshop();
        const values=draft.pools.map(p=>p.items[0]||'…');
        document.getElementById('preview').textContent=draft.nodes?E.scene(draft,{at:0,values}).text:values.join(' · ');
        root.parentElement.scrollTop=scroll;return;
      }
      case 'pool':draft.pools.push({label:'',items:[]});break;
      case 'unpool':draft.pools.pop();break;
      case 'node':draft.nodes.push({text:'',choices:[]});break;
      case 'unnode':draft.nodes.pop();draft.nodes.forEach(n=>n.choices=n.choices.filter(c=>c.to<draft.nodes.length));break;
      case 'add':draft.nodes[i].choices.push({label:'',to:i+1,points:0});break;
      case 'remove':draft.nodes[i].choices.splice(+y,1);break;
    }
    workshop();root.parentElement.scrollTop=scroll;
  }

  async function handle(a){
    if(a.startsWith('nick:'))return nickname(a);
    if(a.startsWith('adv:'))return adventure(a);
    if(a==='stats')return history();
    if(a==='wool'){stats.wool=val('wool')||'Mérinos';localStorage.setItem(statsKey,JSON.stringify(stats));return home()}
    if(a==='resetStats'){if(confirm('Effacer les compteurs de cet appareil ?')){stats={wool:stats.wool};localStorage.setItem(statsKey,JSON.stringify(stats));history()}return}

    if(a==='timer')return showScreen('screen-home');
    if(a==='home')return home();
    if(a==='edit')return editor();
    if(a==='new')return form(custom.length);
    if(a.startsWith('edit'))return form(+a.slice(4));
    if(a.startsWith('del'))return confirm('Supprimer ce modèle ?')&&save(custom.filter((_,i)=>i!==+a.slice(3)));
    if(a==='copy')return document.getElementById('json').select();
    if(a==='import'){
      const obj=JSON.parse(val('json'));
      if(obj.version!==1||!Array.isArray(obj.decks)||obj.decks.length>100)throw Error('Pack invalide');
      return save(custom.concat(obj.decks));
    }
    if(a.startsWith('save')){
      const list=custom.slice();
      const sets=[0,1,2,3].map(i=>val('w'+i));
      while(sets.at(-1)==='')sets.pop();
      list[+a.slice(4)]={title:val('f0'),question:val('f1'),options:[val('f2'),val('f3')],
        wheels:sets.map(s=>s.split('\n').map(line=>{
          const [text,weight='1']=line.split('|');return {text:text.trim(),weight:Number(weight)};
        }))};
      if(val('secret'))list[+a.slice(4)].secret=val('secret').split('\n').map(s=>{
        const [text,weight='1']=s.split('|');return {text:text.trim(),weight:Number(weight)};
      });
      return save(list);
    }
    if(a==='leave'){
      if(room?.phase!=='finished'&&!confirm(room?.host?'Fermer le salon pour tous ?':'Quitter la partie ?'))return;
      if(room&&room.phase!=='finished')api('leave').catch(()=>{});
      clearInterval(poll);poll=null;return home();
    }
    if(a==='join')return page('<h2>Rejoindre un salon</h2>'+nameField+'<label>Code du salon<input id="code" maxlength="6" value="'+esc(location.hash.slice(1,7))+'"></label>'+btn('Rejoindre','enter','main'));
    if(a==='enter')return sync('join',{name:val('nickname-party'),code:val('code').toUpperCase()});
    if(!data&&!room){
      const json=await (await fetch('packs/party.json')).json();
      json.decks.forEach(d=>{d.wheels=d.wheels.map(k=>json.pools[k].map(text=>({text,weight:1})));E.validate(d)});
      data=json;
      for(let i=0;i<bets.length;i++){
        const [title,prompt,key,risks]=bets[i];
        const entries=arr=>arr.map(text=>({text,weight:1}));
        bets[i]=E.validate({title,question:prompt+' · {0}',options:['J’accepte','Je refuse'],wheels:[entries(json.pools[key])],secret:entries(risks)});
      }
    }
    if(a==='quiz'||a==='dilemma'||a==='bet'){game=a;return setup()}
    if(a==='local'||a==='create'){
      bag=[];round=0;summary={};pack=val('pack');
      duration=quiz()&&E.durations.includes(+val('duration'))?+val('duration'):0;
      limit=quiz()&&val('length')==='10'?10:0;
      if(quiz())bag=E.series(data,pack,limit);
      if(a==='create')return sync('create',{game:game==='bet'?'dilemma':game,bet:game==='bet',limit,duration,name:val('nickname-party')});
      players=names();return ready();
    }
    if(a==='start'||a==='reveal')return sync(a);
    if(a==='finish')return room?sync('finish'):finish();
    if(a==='next')return ready();
    if(a.startsWith('stage:')){
      if(a==='stage:menu'){
        staged={card:E.roll(bag.at(-1)),open:new Set()};
        return stagedWheels();
      }
      const i=Number(a.split(':')[1]);
      staged.open.add(i);
      if(motion()){stagedWheels(i);await wait(1550)}
      return stagedWheels();
    }
    if(a==='play'){
      if(staged&&staged.open.size<staged.card.values.length){
        for(let i=0;i<staged.card.values.length;i++){
          if(staged.open.has(i))continue;
          staged.open.add(i);
          if(motion()){stagedWheels(i);await wait(1550)}
        }
        return stagedWheels();
      }
      const card=staged?staged.card:nextCard();

      if(room){
        await sync('play',{card});
        bag.pop();
        return;
      }
      bag.pop();
      current=card;turn=0;counted=false;round++;return animate();
    }
    if(a==='pass')return quiz()&&current.values.length?animate():vote();
    if(a==='timeout'||/^v\d$/.test(a)){
      const ms=Math.round(performance.now()-shownAt);
      const index=a==='timeout'||(duration&&ms>=duration)?-1:+a[1];
      if(room)return sync('vote',{index,ms});
      players[turn].ms=ms;
      players[turn].vote=index;
      if(quiz()){
        const gain=E.points(current.answer,index,ms,duration);
        players[turn].gain=gain;
        players[turn].score+=gain;
      }
      if(++turn===players.length)return result();
      page('<h2>Passe l’appareil à '+esc(players[turn].name)+'</h2>'+btn('À moi de jouer','pass','main'),quit);
    }
  }
  async function dispatch(a){
    if(!a||busy)return;
    busy=true;try{await handle(a)}catch(err){error(err)}finally{busy=false}
  }
  root.addEventListener('click',e=>dispatch(e.target.closest('button')?.dataset.do));
  home();
  if(/^#[A-Z2-9]{6}$/.test(location.hash))handle('join');
  return {home};
})();
