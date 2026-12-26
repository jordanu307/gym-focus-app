"""Render labeled WebGL contact sheets. Review images manually for form and fit."""
from base64 import b64decode
import sys
from playwright.sync_api import sync_playwright
from browser_settings import DEV_URL, CHROME_PATH, SHOTS

stretch = "--stretches" in sys.argv
prefix = "stretch" if stretch else "rig"
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME_PATH)
    page = browser.new_page(reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(DEV_URL + "dev/form/")
    names = page.evaluate("""async stretch => {
      const {stage} = await import('/src/form/stage.js');
      const {rigFor} = await import('/src/form/catalog.js');
      const {EXERCISES, fullName} = await import('/src/data/exercises.js');
      const {library}=await import('/src/data/stretches.js');
      const {stretchRig}=await import('/src/data/stretchRigs.js');
      const exercises = stretch ? Object.values(library) : EXERCISES.filter(rigFor);
      const model = document.createElement('canvas');
      const render = stage(model, {shadows:false});
      window.contactSheet = start => {
        const rows = exercises.slice(start, start+12);
        const out = document.createElement('canvas');
        const width = 172, height = 178;
        out.width = width*8;
        out.height = (height+24)*Math.ceil(rows.length/2);
        const ctx = out.getContext('2d', {willReadFrequently:true});
        ctx.fillStyle = '#fff';
        ctx.fillRect(0,0,out.width,out.height);
        rows.forEach((e,i)=>{
          const r = stretch ? stretchRig(e.id) : rigFor(e);
          const left = (i%2)*width*4;
          const top = Math.floor(i/2)*(height+24);
          ctx.fillStyle = '#171824';
          ctx.font = 'bold 14px Arial';
          ctx.fillText((stretch?e.name:fullName(e))+'   ·   '+e.id,left+5,top+16,width*4-9);
          const angles = [r.angle,r.angle,81,135];
          const phases = [0,.25,.5,.75];
          phases.forEach((cycle,j)=>{
            const x=left+width*j, y=top+22;
            if(stretch){
              const rig = stretchRig(e.id,j===3?"Right":"Left");
              render(rig, j===1 || j===3, j===3?.5:cycle, rig.angle+(j===1?65:0),rig.pitch,1,width,height);
            }else render(r, j===1 || j===2, cycle, angles[j],j===2?6:r.pitch,1,width,height);
            ctx.drawImage(model,x,y,width-1,height-1);
            const pixels=ctx.getImageData(x,y,width-1,height-1).data;
            let dark=0;
            for(let k=0;k<pixels.length;k+=4)if(pixels[k]<180)dark++;
            if(dark<60||dark>width*height*.9)throw Error(e.id+' empty or failed frame '+cycle);
          });
        });
        return out.toDataURL('image/jpeg',.94).split(',')[1];
      };
      return exercises.map(e=>e.id);
    }""", stretch)
    SHOTS.mkdir(exist_ok=True)
    for start in range(0, len(names), 12):
        data = page.evaluate("start => contactSheet(start)", start)
        (SHOTS / f"{prefix}-review-{start//12:02}.jpg").write_bytes(b64decode(data))
        print("Rendered", min(len(names), start+12), "of", len(names), flush=True)
    assert not errors, errors
    browser.close()
