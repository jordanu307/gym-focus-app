import {v} from "./poses.js";
import {skeleton,at,leg,plant,curve,hand,cos,sin} from "./skeleton.js";

// The Smith sleeves ride the fixed rails. The athlete moves under the bar.
export function weightlifting(r,c,female){
  const [y,z,tilt,height,swivel]=curve(c,[
    [0,.864,-.097,-.521,.747,0],
    [.188,.94,.032,-.073,.896,.16],
    [.288,.949,.037,.038,1.17,.362],
    [.391,.794,.011,-.095,1.333,2.13],
    [.495,.754,.004,-.126,1.317,2.44],
    [.655,.943,.052,-.055,1.513,2.44],
    [.735,.943,.052,-.055,1.513,2.44],
    [.879,.916,-.036,-.269,1.006,.26],
    [1,.864,-.097,-.521,.747,0],
  ]);
  const bar=v(0,height,.189);
  return skeleton(c,female,{hip:v(0,y,z),tilt,bar,
    legs:s=>leg(plant(s*.17,.081)),
    arms:(s,sh)=>{
      const grip=at(bar,.353*s);
      const dir=grip.clone().sub(sh).normalize();
      const down=v(1).cross(dir).normalize();
      const side=dir.clone().cross(down).multiplyScalar(s);
      return hand(grip,side.multiplyScalar(cos(swivel)).addScaledVector(down,sin(swivel)));
    }
  });
}
