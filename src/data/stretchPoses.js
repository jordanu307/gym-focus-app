// Points are in the camera plane. From vertical down, positive angles
// reach right. A two-link chain keeps a hand or foot on its support.
export function reach(from, target, sign = 1, upper = 26, lower = 24) {
  const x = target[0]-from[0], y = target[1]-from[1];
  const d = Math.max(.001, Math.hypot(x,y)), u = x/d, v = y/d;
  const r = Math.max(Math.abs(upper-lower), Math.min(d, upper+lower));
  const a = (upper*upper-lower*lower+r*r)/(2*r);
  const b = sign*Math.sqrt(Math.max(0,upper*upper-a*a));
  return [from, [from[0]+a*u-b*v, from[1]+a*v+b*u], [from[0]+r*u,from[1]+r*v]];
}

const point = ([x,y], angle, length) => [x+length*Math.sin(angle), y+length*Math.cos(angle)];
const arm = (s,a,b=a) => {
  const elbow = point(s,a,26);
  return [s,elbow,point(elbow,b,24)];
};
const leg = (h,k,a,foot=1.57) => [h,k,a,point(a,foot,11)];
const signs = [-1,1];

export function stretchPose(id,t) {
  let hip = [110,84], shoulder = [110,40], head = [110,25];
  let front = true, seat, wall, towel, fingers, curve = 0;
  let legs = signs.map(s => leg([110+s*9,84],[110+s*12,122],[110+s*13,158],s*1.57));
  let arms;
  const side = () => {
    front = false;
    legs = [leg(hip,[115,122],[115,158]),leg(hip,[108,122],[108,158])];
  };
  const lean = a => {
    shoulder = point(hip,Math.PI-a,44);
    head = point(shoulder,Math.PI-a,15);
  };
  const sit = () => {
    hip = [110,104]; lean(0);
    seat = [80,140,111];
    legs = signs.map(s => leg([110+s*9,104],[110+s*17,121],[110+s*17,158],s*1.57));
  };
  const sitSide = () => {
    front = false;
    hip = [83,118]; lean(0);
    seat = [63,108,126];
    legs = [leg(hip,[120,122],[119,158]),leg(hip,[121,122],[125,158])];
  };
  if (["chest","tilt","upper","seatedtri","chairsides","widechair","chairreach"].includes(id)) sit();
  const across = s => [shoulder[0]+s*16,shoulder[1]];
  arms = signs.map(s => arm(across(s),s*.24,-s*.08));
  switch (id) {
    case "chest":
      arms = signs.map(s => arm(across(s),s*(.15+.28*t),s*(.29*t-.1)));
      shoulder[1] -= 1.4*t;
      break;
    case "goalpost":
      arms = signs.map(s => arm(across(s),s*(.85+.53*t),s*(2.6+.5*t)));
      break;
    case "clasp":
    case "palms":
      side();
      arms = [arm(shoulder,-.13-t*.56),arm(shoulder,-.13-t*.56)];
      if (id === "clasp") arms[0] = arm(shoulder,-.34-t*.56,.1-t*.56);
      break;
    case "wide":
      arms = signs.map(s => arm(across(s),s*(.66+.65*t)));
      break;
    case "shoulders": {
      const moving = arm(across(-1),.98+.56*t);
      const contact = point(across(-1),.98+.56*t,21);
      arms = [moving,[across(1),[132,63],[contact[0],contact[1]+3]]];
      break;
    }
    case "hug":
      arms = signs.map(s => [across(s),[110+s*(14-11*t),62-6*t],[110-s*(6+8*t),45]]);
      break;
    case "shelf":
      side();
      hip = [86-9*t,85];
      lean(.8+.46*t);
      legs = signs.map(s => [...reach(hip,[82+3*s,158],-1,38,36),[96+3*s,158]]);
      seat = [155,195,66];
      arms = signs.map(s => reach(shoulder,[156+s*2,62]));
      break;
    case "biceps":
      arms[0] = arm(across(-1),-.35-.36*t);
      fingers = [arms[0][2],point(arms[0][2],-.7+.8*t,8)];
      break;
    case "forearms":
    case "palm":
      side();
      arms = [arm(shoulder,1.4),arm(shoulder,.96,1.76)];
      fingers = [arms[0][2],point(arms[0][2],1.13-1.29*t,9)];
      arms[1] = reach(shoulder,[fingers[1][0]-3,fingers[1][1]+1]);
      break;
    case "prayer":
      arms = signs.map(s => [across(s),[110+s*30,53+9*t],[110+s*2,47+14*t]]);
      break;
    case "sides":
    case "chairsides":
    case "crescent": {
      const a = .31*t;
      lean(a);
      arms = signs.map(s => {
        const joint = [shoulder[0]+s*16*Math.cos(a),shoulder[1]+s*16*Math.sin(a)];
        if (id === "crescent" && s < 0) return arm(joint,-2.72-.62*t,-3.05-.55*t);
        return arm(joint,s*.25-a,-a);
      });
      break;
    }
    case "quads": {
      side(); wall = 163;
      const knee = [107,122], ankle = point(knee,-2.65-.32*t,36);
      legs[1] = leg(hip,knee,ankle,-1.1);
      arms = [reach(shoulder,[159,44]),reach(shoulder,ankle,-1)];
      break;
    }
    case "sidequad": {
      front = false;
      hip = [108,153]; shoulder = [64,153]; head = [49,151];
      const knee = [146,151], ankle = point(knee,4.05+.46*t,36);
      legs = [leg(hip,[146,154],[182,154],3.14),leg(hip,knee,ankle,2.85)];
      arms = [arm(shoulder,-1.65,-1.48),reach(shoulder,ankle)];
      break;
    }
    case "chairquad":
      sitSide();
      legs[1] = leg(hip,[93-10*t,140],[62-11*t,157],1.57);
      arms = [arm(shoulder,.25,-.1),reach(shoulder,[94,119],1)];
      break;
    case "inner":
      hip = [110,152]; lean(0);
      legs = signs.map(s => leg([110+s*8,152],[110+s*(32+11*t),123+19*t],[110+s*11,158],-s*1.57));
      arms = signs.map(s => reach(across(s),[110+s*10,155],-s));
      break;
    case "shift":
      hip = [110+13*t,91+9*t]; lean(.12*t);
      legs = signs.map(s => [...reach([hip[0]+s*9,hip[1]],[110+s*40,158],-s,38,36),[110+s*50,158]]);
      arms = signs.map(s => arm(across(s),s*.46,-s*.1));
      break;
    case "widechair":
      legs = signs.map(s => leg([110+s*10,104],[110+s*37,122],[110+s*39,158],s*1.57));
      head[1] += 9*t; shoulder[1] += 7*t;
      arms = signs.map(s => arm(across(s),s*.46,s*.29));
      break;
    case "tilt":
      head = point(shoulder,Math.PI-.34*t,15);
      break;
    case "upper":
      head[0] += 8*t;
      arms = signs.map(s => [[110+s*16+4*t,60],[110+s*15+6*t,82],[110-s*9+5*t,64]]);
      break;
    case "round":
      side(); lean(.16*t);
      head[1] += 4*t; head[0] += 5*t;
      arms = signs.map(s => reach(shoulder,[146+19*t,49+s*2]));
      break;
    case "chairreach":
      arms = signs.map(s => arm(across(s),s*(2.17+.8*t),s*(2.85+.4*t)));
      break;
    case "triceps":
    case "seatedtri": {
      const bent = arm(across(-1),-2.72-.38*t,.41-.26*t);
      arms = [bent,reach(across(1),bent[1],1)];
      break;
    }
    case "elbowwall":
      side(); wall=166;
      hip = [128-10*t,86]; lean(.21+.29*t);
      legs = signs.map(s => [...reach(hip,[122+s*4,158],-1,38,36),[134+s*4,158]]);
      arms = [arm(shoulder,.15), [shoulder,[162,35+4*t],[140,43+4*t]]];
      break;
    case "chairfour":
      sit();
      legs[1] = leg([120,104],[153,100-4*t],[98,110],-1.57);
      shoulder[1] += 5*t; head[1] += 8*t;
      arms = [reach(across(-1),[96,106]),arm(across(1),.55,.31)];
      break;
    case "glutehug":
    case "towel": {
      front = false; hip = [77,153]; lean(.11*t);
      const ankle = [151,154];
      legs = [leg(hip,[115,154],ankle,Math.PI+.29*t),leg(hip,[115,154],ankle,Math.PI+.29*t)];
      if (id === "towel") {
        arms = signs.map(s => arm(shoulder,1.02-.36*t,1.49-.4*t));
        towel = [arms[0][2],[151-4*t,144],arms[1][2]];
      } else {
        const knee = point(hip,2.19+.54*t,38);
        legs[1] = leg(hip,knee,[knee[0]+12,157]);
        arms = signs.map(s => reach(shoulder,[knee[0]+3,knee[1]+6+s*3]));
      }
      break;
    }
    case "chairham":
      sitSide(); lean(.15+.42*t);
      legs[1] = leg(hip,[116,137],[145,158],Math.PI);
      arms = signs.map(s => arm(shoulder,.2+s*.08,.36));
      break;
    case "hinge":
      side(); hip=[95-8*t,88+6*t]; lean(.4+.48*t);
      legs = [leg(hip,[108,122],[90,158]),leg(hip,[115,123],[130,158],Math.PI)];
      arms = signs.map(s => arm(shoulder,-.37+.1*s,-.16));
      break;
    case "cat":
      front=false; hip=[135,118-3*t]; shoulder=[91,109-t]; head=[76+4*t,110+11*t];
      legs = signs.map(s => leg(hip,[136+s*2,156],[172+s*2,157],1.57));
      arms = signs.map(s => reach(shoulder,[91+s*3,158],-1));
      curve = 10*t;
      break;
    case "calves":
    case "soleus": {
      const bent = id === "soleus";
      wall = 163; front=false;
      hip = [95+8*t,(bent ? 92 : 96)+4*t]; lean(.33);
      const back = [bent ? 75 : 55,158];
      if (!bent) {
        hip[1] = 158-Math.sqrt(74**2-(hip[0]-back[0])**2);
        lean(.33);
      }
      legs = [leg(hip,[130+6*t,122],[123,158]),[...reach(hip,back,-1,38,36),[back[0]+12,158]]];
      arms = signs.map(s => reach(shoulder,[159,50+5*s]));
      break;
    }
    case "lower":
    case "double":
    case "glutes":
    case "hamstrings": {
      front = false;
      hip = [103,153]; shoulder = [59,153]; head = [44,152];
      const draw = u => {
        const k = point(hip,3.04+.65*u,38);
        return leg(hip,k,point(k,.81+.42*u,36),2.66);
      };
      const up = draw(id === "double" ? Math.max(0,2*t-1) : t);
      const knee = up[1];
      legs = [leg(hip,[129,125],[144,158]),up];
      if (id === "hamstrings") {
        const k = point(hip,3.14+.20*t,38);
        legs[1] = leg(hip,k,point(k,1.6+1.43*t,36),1.7);
      }
      if (id === "double") legs[0] = draw(Math.min(1,t*1.9));
      if (id === "glutes") legs = [up,leg(hip,[117-8*t,116],[knee[0]+5,knee[1]+5],-1.9)];
      const [x,y] = legs[0] === up ? knee : legs[1][1];
      arms = signs.map(s => reach(shoulder,[x+5,y+12+s*3]));
      break;
    }
    default: throw Error("Missing stretch demonstration: " + id);
  }
  return {hip,shoulder,head,front,arms,legs,seat,wall,towel,fingers,curve};
}
