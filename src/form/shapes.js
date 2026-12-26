import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { v } from "./poses.js";

export function group(parent,x=0,y=0,z=0) {
  const g=new T.Group();
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}

export function material(color,roughness=.64,metalness=0) {
  return new T.MeshStandardMaterial({color,roughness,metalness});
}
export function mesh(parent,geometry,mat,x=0,y=0,z=0) {
  const obj=new T.Mesh(geometry,mat);
  obj.position.set(x,y,z);
  obj.castShadow=true;
  obj.receiveShadow=true;
  parent.add(obj);
  return obj;
}

const sphere=new T.SphereGeometry(1,32,24);
export function oval(parent,mat,x,y,z,rx,ry,rz) {
  const obj=mesh(parent,sphere,mat,x,y,z);
  obj.scale.set(rx,ry,rz);
  return obj;
}
export function box(parent,mat,x,y,z,w,h,d,r=.008) {
  return mesh(parent,new RoundedBoxGeometry(w,h,d,3,r),mat,x,y,z);
}
const Y=v(0,1,0);
export function align(obj,a,b) {
  const delta=b.clone().sub(a);
  obj.quaternion.setFromUnitVectors(Y,delta.normalize());
  obj.position.copy(a);
  return obj;
}
export function rod(parent,mat,a,b,r) {
  const geo=new T.CylinderGeometry(r,r,a.distanceTo(b),40);
  geo.translate(0,a.distanceTo(b)/2,0);
  return align(mesh(parent,geo,mat),a,b);
}

// Loft smooth elliptical sections along the local Y axis. Each row contains
// height, half width, half depth, and optional offsets for the two axes.
export function form(parent,mat,rows) {
  const pts=[],indices=[],n=32;
  const curves=[1,2,3,4].map(k=>new T.SplineCurve(rows.map(row=>new T.Vector2(row[0],row[k]||0))));
  const steps=4*(rows.length-1);
  for(let i=0;i<=steps;i++) {
    const [width,depth,x,z]=curves.map(c=>c.getPoint(i/steps));
    for(let j=0;j<n;j++) {
      const angle=j*2*Math.PI/n;
      pts.push(x.y+width.y*Math.cos(angle),width.x,z.y+depth.y*Math.sin(angle));
      const a=i*n+j,b=i*n+(j+1)%n;
      if(i) indices.push(a-n,a,b-n,b-n,a,b);
    }
  }
  for(let j=1;j<n-1;j++){
    const m=steps*n;
    indices.push(0,j,j+1,m,m+j+1,m+j);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(pts,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return mesh(parent,geometry,mat);
}

// Rotate a limb about its long axis while keeping the sculpted front facing
// along the direction of flexion, including when the athlete lies down.
export function orient(obj,a,b,facing) {
  const y=b.clone().sub(a).normalize();
  const x=y.clone().cross(facing).normalize();
  const z=x.clone().cross(y);
  obj.position.copy(a);
  obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
