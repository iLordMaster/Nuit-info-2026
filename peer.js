/* Manual WebRTC signalling. Game data is limited to two curated clue identifiers.
   A fresh invitation binds each guest to a separate, reliable data channel. */
window.TableLink=(()=>{
  const slots=new Map();let mode='solo',pending=null,upstream=null,guestId=0,sessionPins=new Map(),selfId='Hôte',sealed=false;
  const valid=id=>id==='negative'||id==='ledger';
  const notify=()=>window.dispatchEvent(new Event('tablechange'));
  const send=(ch,msg)=>{if(ch?.readyState==='open')ch.send(JSON.stringify(msg));};
  function snapshot(){return {kind:'snapshot',pins:[...sessionPins.entries()],sealed};}
  function broadcast(){for(const s of slots.values())send(s.channel,snapshot());notify();}
  function attach(ch,id,pc){
    ch.onopen=()=>{if(mode==='host'){send(ch,{kind:'welcome',id});send(ch,snapshot());}notify();};
    ch.onmessage=e=>{
      if(typeof e.data!=='string'||e.data.length>2000)return;
      let m;try{m=JSON.parse(e.data);}catch{return;}
      if(mode==='host'&&m.kind==='pin'&&valid(m.id)){
        if(!sessionPins.has(m.id)&&![...sessionPins.values()].includes(id))sessionPins.set(m.id,id);
        broadcast();
      }else if(mode==='host'&&m.kind==='sign'&&new Set(sessionPins.values()).size===2){
        sealed=true;broadcast();
      }else if(mode==='guest'&&ch===upstream?.channel&&m.kind==='welcome'&&typeof m.id==='string'){selfId=m.id;notify();
      }else if(mode==='guest'&&ch===upstream?.channel&&m.kind==='snapshot'&&Array.isArray(m.pins)){
        sessionPins=new Map(m.pins.filter(p=>Array.isArray(p)&&valid(p[0])&&typeof p[1]==='string'));sealed=m.sealed===true;notify();
      }
    };
    ch.onclose=()=>{if(mode==='host'){slots.delete(id);pc.close();}notify();};
  }
  function connection(){
    if(!window.RTCPeerConnection)throw Error('WebRTC indisponible dans ce navigateur.');
    return new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
  }
  async function description(pc,desc){
    await pc.setLocalDescription(desc);
    await new Promise(ok=>{let timer;const finish=()=>{clearTimeout(timer);pc.removeEventListener('icegatheringstatechange',check);ok();};const check=()=>{if(pc.iceGatheringState==='complete')finish();};timer=setTimeout(finish,5000);pc.addEventListener('icegatheringstatechange',check);check();});
    return btoa(JSON.stringify(pc.localDescription));
  }
  function read(token,type){let d;try{d=JSON.parse(atob(token.trim()));}catch{throw Error('Code illisible. Copiez le code complet.');}if(d.type!==type||typeof d.sdp!=='string')throw Error('Ce code ne correspond pas à cette étape.');return d;}
  async function invite(){
    if(mode==='guest'||slots.size>=3)throw Error('Table complète ou déjà rejointe.');
    if(pending){slots.delete(pending.id);pending.pc.close();pending=null;}
    mode='host';const id='Invité '+(++guestId),pc=connection(),channel=pc.createDataChannel('clock-drawer');
    pending={id,pc,channel};slots.set(id,pending);attach(channel,id,pc);return description(pc,await pc.createOffer());
  }
  async function accept(token){
    const remote=read(token,'offer');if(mode==='host')throw Error('Quittez votre table avant de rejoindre une invitation.');
    upstream?.pc.close();const pc=connection();upstream={pc,channel:null};mode='guest';sessionPins.clear();
    pc.ondatachannel=e=>{upstream.channel=e.channel;attach(e.channel,'Hôte',pc);};
    await pc.setRemoteDescription(remote);return description(pc,await pc.createAnswer());
  }
  async function finish(token){if(!pending)throw Error('Créez une invitation pour cette personne.');await pending.pc.setRemoteDescription(read(token,'answer'));pending=null;notify();}
  function pin(id){if(!valid(id)||(!sessionPins.has(id)&&[...sessionPins.values()].includes(selfId)))return false;if(mode==='guest'){if(upstream?.channel?.readyState!=='open')return false;send(upstream.channel,{kind:'pin',id});}else{if(!sessionPins.has(id))sessionPins.set(id,'Hôte');broadcast();}return true;}
  function sign(){if(new Set(sessionPins.values()).size!==2)return false;if(mode==='guest'){if(upstream?.channel?.readyState!=='open')return false;send(upstream.channel,{kind:'sign'});}else{sealed=true;broadcast();}return true;}
  function leave(){mode='solo';for(const s of slots.values())s.pc.close();slots.clear();upstream?.pc.close();upstream=null;pending=null;sessionPins.clear();selfId='Hôte';sealed=false;notify();}
  return {invite,accept,finish,pin,sign,leave,get mode(){return mode;},get pins(){return sessionPins;},get sealed(){return sealed;},get count(){return mode==='guest'?Number(upstream?.channel?.readyState==='open'):[...slots.values()].filter(s=>s.channel.readyState==='open').length;}};
})();
