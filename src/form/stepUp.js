// Step up with the right or left foot, with an optional knee drive.
// Coordinates stay in the room so the weight-bearing foot never slides.
// Lift each sole above the near edge before crossing it in either direction.
export function stepUp({ hands, elbow, grip, drive = false }) {
  const height = drive ? .45 : .4;
  const ground = [.12, .087, -.12, 0], box = [.12, height + .087, .45, 0];
  const clear = [.12, height + .17, -.114, .08];
  const over = [.12, height + .205, .22, .06];
  const finish = drive ? [.12, .984, .83, .23] : box;
  const side = (start, right) => {
    const key = (t, hip, lead, other, tilt, shift) => ({
      t: start + t * (drive ? .5 : 1), hands, elbow, grip,
      hip: [...hip, shift * (right ? 1 : -1)], tilt, head: -tilt * .6,
      feet: right ? [other, lead] : [lead, other], knee: [.12, .54, 1],
    });
    const up = [
      key(0, [.938,-.12], ground, ground, -.03, 0),
      key(.075, [.91,-.125], clear, ground, -.13, -.078),
      key(.125, [.9,-.075], over, ground, -.18, -.076),
      key(.19, [.912,.023], box, ground, -.21, -.025),
      key(.25, [.96,.174], box, [.12,.092,-.12,.46], -.22, .061),
      key(.327, [height+.753,.32], box, clear, -.155, .088),
      key(.39, [height+.887,.425], box, drive ? [.12,.84,.34,.23] : over, -.093, .086),
      key(.46, [height+.94,.45], box, finish, -.035, drive ? .086 : 0),
    ];
    return [...up, ...up.slice(1).reverse().map(k => ({ ...k, t: 2*start + (drive ? .5 : 1) - k.t }))];
  };
  return {
    keys: drive ? [...side(0, true), ...side(.5, false)] : side(0, true),
    props: [["box", .48, height, .6, .46]], angle: 65, pitch: 9, duration: drive ? 7800 : 5200,
  };
}
