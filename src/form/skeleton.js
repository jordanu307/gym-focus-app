// All coordinates in metres. A pose supplies either fixed endpoints for contact
// or two independent segment directions. Bone lengths are shared with the studio.
import {Quaternion, Euler} from "three";
import {v, lengths, joint, sides, phaseAt} from "./poses.js";

export const {PI,cos,sin,sqrt,abs,min,max}=Math;
export const at=(p,x=0,y=0,z=0)=>p.clone().add(v(x,y,z));
export const along=(p,d,k=1)=>p.clone().addScaledVector(d,k);
export const mid=(a,b,k=.5)=>a.clone().lerp(b,k);
export const arc=(a,x=0)=>v(sin(x),-cos(a)*cos(x),sin(a)*cos(x));
export const mix=(a,b,u)=>a+(b-a)*u;
export const clamp=t=>max(0,min(1,t));
export const smooth=t=>{const x=clamp(t);return x*x*(3-2*x);};
export const step=(t,start,end)=>smooth((t-start)/(end-start));
export const sole=a=>.087*cos(a)+(a>=0?.196:-.076)*sin(a);
export const plant=(x,z,shoe=0,y=0)=>v(x,y+sole(shoe),z);
export const hand=(grip,pole,axis)=>({grip,pole,axis});
export const reach=(upper,lower,axis)=>({upper,lower,axis});
export const leg=(ankle,shoe=0,pole)=>({ankle,shoe,pole});
export const stride=(upper,lower,shoe=0)=>({upper,lower,shoe});
export const relax=s=>({...reach(arc(.025,s*.187),arc(.158,s*.161),v(0,0,s)),relaxed:true}); // an arm with nothing to do

// Cubic interpolation with zero tangent at reversals and shared slopes at joins.
// Keys are [time, value, ...]. Times can be nonuniform for drive/catch timing.
export function curve(t,keys){
  const n=keys.length-1;
  let i=0;
  while(i<n-1&&t>keys[i+1][0])i++;
  const a=keys[i],b=keys[i+1],dt=b[0]-a[0],u=clamp((t-a[0])/dt);
  const slope=(j,k)=>{
    if(!j||j===n)return 0;
    const prev=keys[j-1],next=keys[j+1],point=keys[j];
    const l=(point[k]-prev[k])/(point[0]-prev[0]),r=(next[k]-point[k])/(next[0]-point[0]);
    return l*r<=0?0:2*l*r/(l+r);
  };
  return a.slice(1).map((x,j)=>{
    const k=j+1;
    return mix(x,b[k],smooth(u))+dt*u*(1-u)*((1-u)*slope(i,k)-u*slope(i+1,k));
  });
}

export function skeleton(c,female,{hip=v(0,.947,0),tilt=0,twist=0,roll=0,head=0,legs,arms,...extras}){
  const orientation=new Quaternion().setFromEuler(new Euler(-tilt,twist,roll,"ZXY"));
  // Raise the upper trunk over the supporting arm when lying on one side.
  if(extras.sideLying)orientation.premultiply(new Quaternion().setFromAxisAngle(v(1),-.119));
  const up=v(0,1).applyQuaternion(orientation),front=v(0,0,1).applyQuaternion(orientation);
  const side=v(1).applyQuaternion(orientation);
  const local=(y,z=0,x=0)=>along(along(along(hip,up,y),front,z),side,x);
  const shoulder=local(lengths.torso);
  const width=female?.181:.206;
  const info={hip,tilt,up,front,side,local,orientation,head,shoulder,width,c,t:phaseAt(c),...extras};
  const limbs=sides.map(s=>{
    const socket=along(hip,extras.sideLying||extras.turn?side:v(1),s*(female?.107:.096));
    const lower=legs?.(s,socket,info)||leg(plant(s*.151,.041));
    const {shoe=0,yaw,roll:shoeRoll,lying}=lower;
    let {ankle}=lower,knee;
    if(ankle)knee=joint(socket,ankle,lengths.thigh,lengths.shin,lower.pole||v(.136*s,.5,1));
    else{
      knee=along(socket,lower.upper.clone().normalize(),lengths.thigh);
      ankle=along(knee,lower.lower.clone().normalize(),lengths.shin);
    }
    const sh=along(shoulder,side,s*width);
    const upper=arms?.(s,sh,{...info,knee,ankle,socket})||relax(s);
    let {grip,axis=v(1)}=upper,elbow,fold;
    if(grip){
      const pole=(upper.pole||v(.31*s,-1,-.21)).clone();
      elbow=joint(sh,grip,lengths.arm,lengths.forearm,pole);
      fold=pole.negate();
    }
    else{
      elbow=along(sh,upper.upper.clone().normalize(),lengths.arm);
      grip=along(elbow,upper.lower.clone().normalize(),lengths.forearm);
    }
    const {twist,flex,flat,point,onto,neutral,idle}=upper;
    return {s,shoulder:sh,socket,knee,ankle,elbow,grip,axis,shoe,fold,twist,flex,flat,point,onto,neutral,idle:idle??upper.relaxed,...(yaw!=null&&{yaw}),...(shoeRoll!=null&&{roll:shoeRoll}),...(lying&&{lying})};
  });
  return {...info,limbs,bar:info.bar||mid(limbs[0].grip,limbs[1].grip)};
}
