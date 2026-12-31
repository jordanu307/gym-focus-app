export {resolveTiming} from "./catalog.js";
import * as T from "three";
import { athlete } from "./athlete.js";
import { apparatus } from "./apparatus.js";
import { sample } from "./movements.js";
import { v } from "./poses.js";
import { group } from "./shapes.js";

export function modelTarget(lift) {
  return {Chest:"bench",Quads:"squat",Biceps:"curl",Glutes:"hip",Lats:"lat","Upper back":"lat"}[lift.target] || lift.target || lift.id;
}

// Cache the whole rep, so fitting a new viewpoint never moves the camera
// during a set. Ignore shadows and project the actual mesh bounds.
function bounds(root,apply,steps) {
  const points=[];
  for(let i=0;i<=steps;i++){
    apply(i/steps);
    root.updateMatrixWorld(true);
    root.traverse(obj=>{
      if(!obj.isMesh || !obj.castShadow) return;
      const geo=obj.geometry;
      if(!geo.boundingBox) geo.computeBoundingBox();
      const {min,max}=geo.boundingBox;
      for(const x of [min.x,max.x]) for(const y of [min.y,max.y]) for(const z of [min.z,max.z])
        points.push(v(x,y,z).applyMatrix4(obj.matrixWorld));
    });
  }
  return points;
}
// Arm and neck stretches zoom in on the upper body, where everything happens.
const closeUp=(points,floor)=>points.filter(p=>p.y>floor);

export function stage(canvas,{shadows=true}={}) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  // Same background as the page around it, light or dark.
  const backdrop=canvas.isConnected?getComputedStyle(canvas).getPropertyValue("--stage").trim():"";
  renderer.setClearColor(backdrop||0xf1f1f8);
  renderer.shadowMap.enabled=shadows;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,30);
  scene.add(new T.HemisphereLight(0xfffaff,0xe3e4ff,1.68));
  const key=new T.DirectionalLight(0xfffaf6,2.03);
  key.position.set(2.6,5,3.3);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-2,right:2,top:2.55,bottom:-1.6,near:.5,far:12});
  key.shadow.bias=-.00035;
  key.shadow.normalBias=.004;
  key.shadow.radius=4;
  scene.add(key);
  const rim=new T.DirectionalLight(0xd5deff,2.5);
  rim.position.set(-2,3,-3);
  scene.add(rim);
  const floor=new T.Mesh(new T.PlaneGeometry(30,30),new T.ShadowMaterial({opacity:.105,color:0x2e3156}));
  floor.rotation.x=-Math.PI/2;
  floor.receiveShadow=true;
  scene.add(floor);

  const c=document.createElement("canvas"); c.width=c.height=128;
  const ctx=c.getContext("2d"),gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,"#191e3a63"); gradient.addColorStop(.42,"#22244736"); gradient.addColorStop(1,"#22244700");
  ctx.fillStyle=gradient; ctx.fillRect(0,0,128,128);
  const shadowMap=new T.CanvasTexture(c);
  const cache=new Map();
  function release(root){
    root.removeFromParent();
    const assets=new Set();
    root.traverse(obj=>{
      if(!obj.isMesh)return;
      assets.add(obj.geometry);
      assets.add(obj.material);
      if(obj.material.map&&obj.material.map!==shadowMap)assets.add(obj.material.map);
    });
    for(const asset of assets)asset.dispose();
  }
  function model(lift,female) {
    const k=lift.id+female;
    if(cache.has(k)) return cache.get(k);
    if(cache.size>=5){
      const [old,item]=cache.entries().next().value;
      release(item.root);
      cache.delete(old);
    }
    const root=group(scene);
    const glow=["stretch","warmup"].includes(lift.motion)&&{parts:lift.glow,side:lift.both?0:lift.direction};
    const move=athlete(root,modelTarget(lift),female,glow||undefined),gear=apparatus(root,lift,female);
    function shadow(x,z,w,d,a){
      const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shadowMap,transparent:true,opacity:a,depthWrite:false}));
      m.rotation.x=-Math.PI/2; m.position.set(x,.002,z);root.add(m);
      return m;
    }
    if(!lift.motion)for(const {ankle} of sample(lift,0,female).limbs) shadow(ankle.x,ankle.z+.06,.33,.55,.78);
    const ground=shadow(0,lift.id==="lat"?.44:0,1.65,lift.id==="curl"||lift.id==="squat"?1.06:2.1,.48);
    const item={root,draw(p,side){
      move(p);
      gear(p,side);
      if(lift.motion==="hopSprint")ground.position.set(p.hip.x,.002,p.hip.z);
    }};
    // The farthest reach of the sprint is between strides, just before the turn.
    const steps=lift.motion==="hopSprint"?40:10;
    item.points=bounds(root,t=>item.draw(sample(lift,t,female),0),steps);
    if(lift.crop)item.points=closeUp(item.points,lift.crop);
    cache.set(k,item);
    return item;
  }

  let viewKey;
  const render=(lift,female,cycle,yaw,pitch,zoom,w,h)=>{
    const current=model(lift,female);
    for(const item of cache.values()) item.root.visible=item===current;
    const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
    // A released tire cannot roll back into the athlete. The pose curve
    // reaches the landing halfway through its symmetric cycle. Hold that
    // landing briefly and cut directly to the next setup.
    const flip=lift.motion==="combat"&&lift.has("flip");
    const time=flip?Math.min(.5,cycle*.563):cycle;
    current.draw(sample(lift,time,female),Math.sin(a)*Math.cos(b));
    const key=[lift.id,female,yaw,pitch,zoom,w,h].join("/");
    if(key!==viewKey) {
      viewKey=key;
      renderer.setSize(w,h,false);
      camera.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).multiplyScalar(7);
      camera.lookAt(0,0,0);
      camera.updateMatrixWorld();
      const box=new T.Box3(), corner=v();
      for(const point of current.points) box.expandByPoint(corner.copy(point).applyMatrix4(camera.matrixWorldInverse));
      const size=box.getSize(v()),center=box.getCenter(v());
      const half=Math.max(size.y,size.x*h/w)*.54/zoom;
      camera.left=center.x-half*w/h;
      camera.right=center.x+half*w/h;
      camera.top=center.y+half;
      camera.bottom=center.y-half;
      camera.updateProjectionMatrix();
    }
    renderer.render(scene,camera);
  };
  render.dispose=()=>{
    release(scene);
    cache.clear();
    shadowMap.dispose();
    key.shadow.dispose();
    renderer.dispose();
  };
  return render;
}
