/* A tabletop exhibit in two time periods. The archive scan stays available in 2D. */
window.MuseumRoom=(()=>{
  const canvas=document.querySelector('#gallery'),hero=document.querySelector('.hero'),hud=document.querySelector('.walkhud'),pad=document.querySelector('.direction');
  const keys=new Set();let renderer,scene,camera,era=2046,walk=false,yaw=0,pitch=0,drag=null,dirty=true,wall,light,plaque;
  const textures={};let pastWing,futureWing,barriers,opened=false;
  const texturize=(title,sub)=>{
    const tile=document.createElement('canvas');tile.width=1600;tile.height=320;const g=tile.getContext('2d');
    g.fillStyle='#202a25';g.fillRect(0,0,1600,320);g.fillStyle='#c0ccaa';g.font='26px monospace';g.fillText(sub,42,74);g.font='96px Georgia';g.fillText(title,40,220);
    const t=new THREE.CanvasTexture(tile);t.colorSpace=THREE.SRGBColorSpace;return t;
  };
  function cube(x,y,z,w,h,d,color,parent=scene){
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.8}));m.position.set(x,y,z);parent.add(m);return m;
  }
  function init(){
    renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
    scene=new THREE.Scene();scene.background=new THREE.Color('#252e28');
    camera=new THREE.PerspectiveCamera(46,1,.05,60);
    scene.add(new THREE.HemisphereLight(0xfff9e5,0x7c8269,2));
    light=new THREE.DirectionalLight(0xffe4ba,2.9);light.position.set(-4,9,6);scene.add(light);
    wall=cube(0,2.85,-5,20,5.7,.15,'#37443a');cube(0,-.08,0,20,.16,18,'#727468');
    cube(-10,2.85,0,.15,5.7,18,'#40473e');cube(10,2.85,0,.15,5.7,18,'#475045');cube(0,2.85,9,20,5.7,.15,'#354437');cube(0,5.75,0,20,.15,18,'#303931');
    for(let i=-9;i<=9;i+=1.5){cube(i,.006,1,.014,.008,15,'#52584d');cube(i,4.86,-4.86,.08,1.65,.12,'#5a6552');}
    for(let z=-4;z<9;z+=1.5)cube(0,.007,z,20,.008,.012,'#55594e');
    const X=2.62;
    for(let x=-9;x<10;x+=3.2){cube(x,5.44,-.2,.10,.18,9,'#4e5144');cube(x,5.32,-1,.6,.05,1.5,'#ded5b7');}
    cube(X,.19,-.25,4.55,.38,2.5,'#777b70');cube(X,.77,-.25,3.79,.82,1.87,'#6b7065');
    cube(X,1.24,-.25,4.30,.13,2.15,'#b2aa91');
    // A raked print on its conservation easel, photographed and filed as a museum exhibit.
    const easel=new THREE.Group();easel.position.set(X,2.18,-.30);easel.rotation.set(-.20,-.13,-.018);scene.add(easel);
    cube(0,0,-.07,3.67,2.69,.12,'#443e31',easel);cube(0,0,.006,3.55,2.57,.04,'#dcd3b8',easel);
    const photo=new THREE.TextureLoader().load(window.ARCHIVE_PHOTO,()=>dirty=true);photo.colorSpace=THREE.SRGBColorSpace;
    const plate=new THREE.Mesh(new THREE.PlaneGeometry(3.21,2.31),new THREE.MeshBasicMaterial({map:photo}));plate.position.z=.029;easel.add(plate);
    cube(X,.92,.70,.90,.17,.015,'#26332c');
    barriers=new THREE.Group();scene.add(barriers);
    for(const side of [-1,1]){cube(X+side*2.26,.92,1.22,.035,1.82,.035,'#9b9371',barriers);}
    cube(X,.82,1.22,4.52,.025,.025,'#938d75',barriers);
    pastWing=new THREE.Group();futureWing=new THREE.Group();scene.add(pastWing,futureWing);pastWing.visible=false;
    // Period-specific furnishings surround the shared frame and brass clock.
    cube(-3.6,.58,-1.7,3.4,1.15,1.3,'#624434',pastWing);
    for(let i=0;i<3;i++){cube(-4.64+i,1.18,-1.7,.81,.10,.86,'#c5b89d',pastWing);cube(-4.64+i,1.24,-1.7,.70,.025,.76,'#605a4f',pastWing);}
    cube(-3.1,3.09,-3.8,6.5,.025,.025,'#aea180',pastWing);
    for(let i=0;i<4;i++){
      const sheet=cube(-5.65+i*1.54,2.46,-3.80,1.18,1.11,.03,'#e5d7bb',pastWing);
      const print=new THREE.Mesh(new THREE.PlaneGeometry(1.01,.85),new THREE.MeshBasicMaterial({map:photo}));print.position.set(sheet.position.x,2.46,-3.775);pastWing.add(print);
      cube(sheet.position.x,3.03,-3.8,.045,.15,.06,'#8c724b',pastWing);
    }
    cube(-1.55,3.61,-4.80,1,.16,.08,'#c15037',pastWing);
    const dial=document.createElement('canvas');dial.width=256;dial.height=256;const dg=dial.getContext('2d');dg.translate(128,128);
    for(const [r,c] of [[124,'#8f7548'],[116,'#cab17a'],[105,'#e0dbc1']]){dg.fillStyle=c;dg.beginPath();dg.arc(0,0,r,0,2*Math.PI);dg.fill();}
    dg.fillStyle='#25302b';for(let i=0;i<12;i++){dg.save();dg.rotate(i*Math.PI/6);dg.fillRect(-2,-94,4,11);dg.restore();}
    dg.fillRect(-2,-65,4,65);dg.rotate(2);dg.fillRect(-3,-53,6,55);
    const ct=new THREE.CanvasTexture(dial);ct.colorSpace=THREE.SRGBColorSpace;
    const clock=new THREE.Mesh(new THREE.PlaneGeometry(1.02,1.02),new THREE.MeshBasicMaterial({map:ct,transparent:true}));clock.position.set(-2.25,2.6,-4.80);scene.add(clock);
    // M-17 is an original fictional plaster relief. P-17 is the real historical print.
    const CX=5.62,CZ=.05;
    cube(CX,.57,CZ,1.52,1.14,1.52,'#71766b',futureWing);
    const slabG=new THREE.PlaneGeometry(1.35,1.38,68,72),pos=slabG.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),u=x+.12*y,v=y-.02;
      const mask=Math.min(1,Math.max(0,(1-(u/.29)**2-(v/.57)**2)*5));
      const grooves=.5+.5*Math.cos(v*68+Math.abs(u)*4);
      pos.setZ(i,.055+mask*(.09+.10*grooves)+.009*Math.sin(67*x+12*y)*Math.cos(47*y));
    }
    slabG.computeVertexNormals();const relief=new THREE.Mesh(slabG,new THREE.MeshStandardMaterial({color:'#c1ab8c',roughness:.94,side:THREE.DoubleSide}));
    relief.rotation.x=-1.14;relief.position.set(CX,1.51,CZ);futureWing.add(relief);
    for(let i=0;i<3;i++)cube(-6.0+i*1.72,2.32,-4.84,1.56,2.80,.08,'#52685b',futureWing);
    const shadow=document.createElement('canvas');shadow.width=128;shadow.height=128;const g=shadow.getContext('2d'),v=g.createRadialGradient(64,64,4,64,64,64);v.addColorStop(0,'#0e140eaa');v.addColorStop(.52,'#0e140e80');v.addColorStop(1,'#0e140e00');g.fillStyle=v;g.fillRect(0,0,128,128);
    const contact=new THREE.Mesh(new THREE.PlaneGeometry(6.9,4.7),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadow),transparent:true,depthWrite:false}));contact.rotation.x=-Math.PI/2;contact.position.set(X,.018,-.1);scene.add(contact);
    textures[2046]=texturize('Galerie des traces','MUSÉE DES RÉUSSITES HUMAINES  /  2046');
    textures[2006]=texturize('Chambre des tirages','ARCHIVES PHOTOGRAPHIQUES  /  2006');
    plaque=new THREE.Mesh(new THREE.PlaneGeometry(6.6,1.32),new THREE.MeshBasicMaterial({map:textures[2046]}));plaque.position.set(2.2,3.54,-4.9);scene.add(plaque);
    for(const x of [-2.8,7]){cube(x,2.62,-4.85,.06,4.8,.05,'#b0b790');}
    function resize(){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);camera.aspect=canvas.clientWidth/canvas.clientHeight;camera.updateProjectionMatrix();if(!walk)home();dirty=true;}
    new ResizeObserver(resize).observe(canvas);resize();
    let prev=0;
    function frame(t){
      const dt=Math.min(.05,(t-prev)/1000);prev=t;
      if(walk&&keys.size&&!document.querySelector('dialog[open]')){
        const f=+(keys.has('KeyW')||keys.has('ArrowUp'))-+(keys.has('KeyS')||keys.has('ArrowDown'));
        const s=+keys.has('KeyD')-+keys.has('KeyA');yaw+=(+keys.has('ArrowLeft')-+keys.has('ArrowRight'))*dt*1.8;
        const step=dt*3.5/Math.max(1,Math.hypot(f,s));
        const x=camera.position.x+(s*Math.cos(yaw)-f*Math.sin(yaw))*step,z=camera.position.z-(f*Math.cos(yaw)+s*Math.sin(yaw))*step;
        const clear=(x,z)=>Math.abs(x)<9.6&&z>-4.6&&z<8.6&&(Math.abs(x-X)>2.56||Math.abs(z+.25)>1.61)&&(era===2046?(Math.abs(x-CX)>1.02||Math.abs(z-CZ)>1.02):(Math.abs(x+3.6)>1.97||Math.abs(z+1.7)>.92));
        if(clear(x,camera.position.z))camera.position.x=x;if(clear(camera.position.x,z))camera.position.z=z;aim();
      }
      if(dirty){renderer.render(scene,camera);dirty=false;}requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function home(){
    const small=innerWidth<=740;
    camera.position.set(small?3.2:1.3,small?2.75:2.23,small?8.3:7.1);
    camera.lookAt(small?2.65:.35,small?.56:2.07,-.35);
  }
  function aim(){camera.rotation.set(pitch,yaw,0,'YXZ');dirty=true;}
  function enter(y=era){
    if(!renderer)return false;
    setEra(y);walk=true;keys.clear();hero.classList.add('walkmode');hud.hidden=false;pad.hidden=false;
    camera.position.set(2.8,1.76,4.8);yaw=0;pitch=.055;aim();canvas.focus();return true;
  }
  function leave(){walk=false;keys.clear();hero.classList.remove('walkmode');hud.hidden=pad.hidden=true;if(renderer)home();dirty=true;}
  function setEra(y){era=y;document.querySelector('#roomTitle').textContent=y===2006?'2006 · Chambre des tirages':'2046 · Galerie des traces';
    if(!plaque)return;pastWing.visible=y===2006;futureWing.visible=y===2046;barriers.visible=!(opened&&y===2046);
    plaque.material.map=textures[y];wall.material.color.set(y===2006?'#695247':'#37443a');light.color.set(y===2006?'#ffc9a1':'#ffe4ba');dirty=true;}
  function release(){opened=true;setEra(2046);}
  const movement=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
  window.addEventListener('keydown',e=>{if(walk&&!document.querySelector('dialog[open]')&&movement.includes(e.code)){e.preventDefault();keys.add(e.code);}});
  window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>keys.clear());
  canvas.onpointerdown=e=>{if(walk){canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];}};
  canvas.onpointermove=e=>{if(drag){yaw-=(e.clientX-drag[0])*.004;pitch=THREE.MathUtils.clamp(pitch-(e.clientY-drag[1])*.004,-1.12,1.12);drag=[e.clientX,e.clientY];aim();}};
  canvas.onlostpointercapture=()=>drag=null;
  for(const b of pad.querySelectorAll('button')){b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);};b.onlostpointercapture=()=>keys.delete(b.dataset.key);}
  try{init();}catch{canvas.hidden=true;renderer=null;document.querySelector('#walk').textContent='Inspecter en 2D ↗';}
  return {enter,leave,setEra,release,get era(){return era;}};
})();
