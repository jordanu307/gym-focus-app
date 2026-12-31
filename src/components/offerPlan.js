import { ask } from "./Ask.jsx";
import { newPlan, savePlan } from "../lib/plan.js";

export async function offerPlan() {
  const id = newPlan();
  if (id && await ask({ title: "Update your routines to match?", body: "Your week gets new routines. Ones you edited or made yourself stay.", yes: "Update", good: true })) savePlan(id);
}
