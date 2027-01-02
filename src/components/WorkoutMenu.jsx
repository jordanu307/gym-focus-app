// The ••• menu of one of your workouts: share it, save it as a routine, do it again, fix it or delete it.
import { useEffect, useState } from "react";
import { ask } from "./Ask.jsx";
import Sheet from "./Sheet.jsx";
import { getState, useStore, deleteWorkout, freeName, routineFromWorkout, saveRoutine, setShareVideo, setVisibility } from "../lib/store.js";
import { useAccount } from "../lib/account.js";
import { deleteTimelapse } from "../lib/frames.js";
import { shareOrDownload } from "../lib/timelapse.js";
import { workoutPicture } from "../lib/shareCard.js";
import { haptic } from "../lib/haptics.js";
import { IconCheck, IconCopy, IconKeep, IconLock, IconPencil, IconPlay, IconShare, IconTrash, IconUsers } from "./icons.jsx";
import { IN_APP } from "../lib/native.js";

const Row = ({ icon: Icon, children, ...rest }) => <li><button {...rest}><span className="menu-label"><Icon size={26} />{children}</span></button></li>;

export default function WorkoutMenu({ w, nav, onClose, onDeleted }) {
  const { user } = useAccount();
  const [saved, setSaved] = useState(false), [sharing, share] = useState(false);
  const go = (fn) => () => { haptic(); onClose(); fn(); };
  const keep = () => {
    const r = routineFromWorkout(w);
    saveRoutine({ ...r, name: freeName(r.name, getState().routines) }); haptic("success"); setSaved(true);
  };
  const remove = async () => {
    if (!await ask({ title: "Delete this workout?", body: w.timelapse?.frames ? "Its timelapse goes too. You can’t undo this." : "You can’t undo this.", yes: "Delete" })) return;
    if (w.timelapse) await deleteTimelapse(w.id, w.timelapse.chunks || 0).catch(() => {});
    onDeleted?.();
    deleteWorkout(w.id);
  };
  if (sharing) return <SharePicture w={w} onClose={onClose} />;
  return <Sheet title={w.title} onClose={onClose}>
    <ul className="menu icons">
      <Row icon={IconShare} onClick={() => { haptic(); share(true); }}>Share workout</Row>
      <Row icon={saved ? IconCheck : IconKeep} disabled={saved} onClick={keep}>{saved ? "Saved as routine" : "Save as routine"}</Row>
      <Row icon={IconCopy} onClick={go(() => nav.copy(w))}>Copy workout</Row>
      <Row icon={IconPencil} onClick={go(() => nav.edit(w.id))}>Edit workout</Row>
      <Row icon={w.visibility === "private" ? IconUsers : IconLock} onClick={go(() => setVisibility(w.id, w.visibility === "private" ? "friends" : "private"))}>{w.visibility === "private" ? "Share with friends" : "Make private (only me)"}</Row>
      {user && w.visibility !== "private" && w.timelapse?.clip && <Row icon={IconPlay} onClick={go(() => setShareVideo(w.id, !w.shareVideo))}>{w.shareVideo ? "Stop sharing the video" : "Share the video for 7 days"}</Row>}
      <Row icon={IconTrash} className="danger" onClick={go(remove)}>Delete workout</Row>
    </ul>
  </Sheet>;
}

// See the picture first, then send it.
function SharePicture({ w, onClose }) {
  const { profile, workouts, customExercises } = useStore();
  const [pic, setPic] = useState(null), [note, say] = useState("");
  useEffect(() => {
    let url, gone = false;
    workoutPicture(w, { profile, workouts, customExercises }).then((blob) => { if (!gone) setPic({ blob, url: (url = URL.createObjectURL(blob)) }); }).catch(() => say("The picture couldn't be made. Try again."));
    return () => { gone = true; if (url) URL.revokeObjectURL(url); };
  }, [w]); // eslint-disable-line react-hooks/exhaustive-deps
  const file = `${w.title.replace(/[^\w ]+/g, "").trim() || "workout"}.png`;
  const phone = IN_APP || (typeof navigator !== "undefined" && !!navigator.canShare);
  const send = async () => {
    haptic(); const r = await shareOrDownload(pic.blob, file);
    if (r === "shared") onClose(); else if (r === "downloaded") say("Saved to your downloads.");
  };
  return <Sheet title="Share workout" onClose={onClose} foot={<button className="btn accent wide" disabled={!pic} onClick={send}>{phone ? <><IconShare size={22} /> Share</> : "Save picture"}</button>}>
    <div className="share-pic">{pic ? <img src={pic.url} alt={`${w.title}, as a picture`} /> : <i aria-hidden="true" />}</div>
    {note && <p className="sheet-line" role="status">{note}</p>}
  </Sheet>;
}
