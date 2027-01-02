// You deleted an account and signed in to another one on the same phone. The old workouts are still here, but they could be
// someone else's, so nothing moves until you say they're yours.
import { useEffect } from "react";
import { ask } from "./Ask.jsx";
import { useAccount } from "../lib/account.js";
import { leftBehind, settle } from "../lib/localAccount.js";
import { adopt, IS_DEMO } from "../lib/store.js";

export default function LeftBehind() {
  const { user } = useAccount();
  useEffect(() => {
    if (IS_DEMO || !user) return;
    const id = setTimeout(async () => {
      const old = leftBehind(); if (!old) return;
      const n = old.state.workouts?.length || 0, one = n === 1, what = n ? `${n} ${one ? "workout" : "workouts"}` : "Routines";
      const yes = await ask({ title: one ? "Is this workout yours?" : n ? "Are these workouts yours?" : "Are these routines yours?", yes: one ? "Add it" : "Add them", no: "Not mine", good: true,
        body: `${what} from a deleted account ${one ? "is" : "are"} still on this phone. ${one ? "It goes" : "They go"} into ${user.email || "this account"} if you add ${one ? "it" : "them"}.` });
      if (yes) adopt(old.state);
      settle(old, yes);
    }, 2500);
    return () => clearTimeout(id);
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
