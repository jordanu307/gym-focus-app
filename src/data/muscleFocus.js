// Qualitative movement emphasis, not activation percentages. Keep both heads
// on curls. Grip studies don't justify claiming one head is isolated.
// https://pubmed.ncbi.nlm.nih.gov/36976950/ (curl grip)
// https://pubmed.ncbi.nlm.nih.gov/35819335/ (overhead elbow extension)
// https://pubmed.ncbi.nlm.nih.gov/33049982/ (incline press)
// https://pubmed.ncbi.nlm.nih.gov/15228624/ (row and pulldown)
const bi="biLong biShort",tri="triLong triOuter triInner",quads="quadMid quadOuter quadInner";
const ham="hamOuter hamInner",chest="upperPec pec",calves="gastroc soleus";
function focus(title,main,also=""){
  return {title,primary:main.split(" ").filter(Boolean),secondary:also.split(" ").filter(Boolean)};
}

export function muscleFocus(e){
  const name=e.name.toLowerCase();
  const has=re=>re.test(name);
  switch(e.target){
    case "Biceps":
      if(has(/hammer|reverse|zottman/))return focus("Elbow flexors",bi+" brachialis radial");
      return focus("Both biceps heads",bi,"brachialis radial");
    case "Triceps":
      if(has(/overhead|behind the head/))return focus("Triceps · long head","triLong","triOuter triInner");
      return focus("All three triceps heads",tri,has(/bench press|floor press|dip|push.up|close.grip press|board press|chest throw|pin press/)?chest+" anterior":"");
    case "Chest":{
      if(has(/pullover/))return focus("Chest and lats",chest+" lats","triLong");
      const press=has(/press|push.?up|dip/);
      const also="anterior"+(press?" "+tri:"");
      if(has(/incline/) && !has(/push/))return focus("Upper chest","upperPec","pec "+also);
      if(has(/decline|chest dip/)&&!has(/push/))return focus("Mid and lower chest","pec","upperPec "+also);
      return focus("Pectorals",chest,also);
    }
    case "Shoulders":
      if(has(/external rotation|internal rotation/))return focus("Rotator cuff region","cuff",has(/external/)?"rear":"anterior");
      if(has(/rear|reverse fly|back fly|pull apart|bent.over.*lateral|row to neck/))return focus("Rear delts","rear","midBack cuff");
      if(has(/lateral|upright row|crucifix|iron cross|power partials/)&&!has(/front/))return focus("Side delts","lateral","trapTop");
      if(has(/front|car drivers|straight raises/))return focus("Front delts","anterior","upperPec");
      return focus("Front and side delts","anterior lateral",has(/press|jerk|thruster|push.up|jammer/)?
        tri+" trapTop":"trapTop");
    case "Traps":
      if(has(/scapular/))return focus("Lower traps","trapLow","lats midBack");
      return focus("Upper traps","trapTop",has(/row|pull/)?"lateral "+bi:"flexors");
    case "Lats":
      return focus("Lats","lats",has(/straight.arm|pullover|pushdown|slam|throw/)?"triLong pec":bi+" midBack trapLow");
    case "Upper back":
      if(has(/face pull/))return focus("Rear delts and mid back","rear midBack","cuff");
      return focus("Mid traps and rhomboids","midBack","lats rear "+bi);
    case "Lower back":
      return focus("Spinal erectors","spine",ham+" gluteMax"+(has(/deadlift|rack pull/)?" flexors":""));
    case "Abs":
      if(has(/twist|side|oblique|windmill|heel touch|rotation|wood|chop|bike|bicycle|pallof/))return focus("Obliques","oblique","abs");
      return focus("Abdominals","abs","oblique"+(has(/leg|knee|sit.up|scissor|flutter/)?" hipFlex":""));
    case "Glutes":return focus("Gluteus maximus","gluteMax",ham+" gluteSide");
    case "Quads":
      return focus("Quadriceps",quads,has(/leg extension|sissy squat/)?"":"gluteMax adductors"+(has(/jump|sprint|skip|bound/)?" "+calves:""));
    case "Hamstrings":
      if(has(/clean|snatch|jump|skip/))return focus("Hip and knee extension",ham+" gluteMax "+quads,"trapTop "+calves);
      return focus("Hamstrings",ham,has(/leg curl/)?"gastroc":"gluteMax spine");
    case "Abductors":return focus("Outer hip","gluteSide","gluteMax");
    case "Adductors":return focus("Inner thigh","adductors",has(/lateral|carioca/)?"gluteSide "+quads:"");
    case "Calves":
      if(has(/reverse/))return focus("Front of shin","shin");
      if(has(/seated/))return focus("Soleus","soleus","gastroc");
      return focus("Calves",calves);
    case "Neck":
      if(has(/isometric/))return focus("Neck","neckFront neckBack");
      return has(/face up/)?focus("Front of neck","neckFront"):focus("Back of neck","neckBack","trapTop");
    case "Forearms":
      if(has(/down|reverse wrist/))return focus("Wrist extensors","extensors");
      if(has(/pronation|supination|roller/))return focus("Forearms","flexors extensors");
      return focus("Wrist and finger flexors","flexors","extensors");
    case "Cardio":
      if(has(/rowing/))return focus("Legs and back",quads+" gluteMax lats","midBack "+ham+" "+bi);
      if(has(/rope/))return focus("Calves",calves,quads+" flexors");
      if(has(/boxing/))return focus("Shoulders and core","anterior oblique",tri+" "+calves);
      if(has(/burpee/))return focus("Legs and chest",quads+" gluteMax "+chest,tri+" abs");
      if(has(/jack|skating/))return focus("Hips and calves","gluteSide "+calves,quads+(has(/jack/)?" lateral":""));
      return focus("Quads and glutes",quads+" gluteMax",ham+" "+calves);
    // Custom entries only have a broad group. Avoid guessing a specific head.
    default:return focus("General area",({arms:bi+" "+tri,chest,shoulders:"anterior lateral rear",
      back:"lats midBack spine",core:"abs oblique",legs:quads+" "+ham+" gluteMax"})[e.muscle]||"");
  }
}
