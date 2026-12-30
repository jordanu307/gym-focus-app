import { useState } from "react";
import { useStore } from "../lib/store.js";
import { saveProfile } from "../lib/account.js";
import { haptic } from "../lib/haptics.js";
import { Avatar } from "./Cover.jsx";
import { IconImage } from "./icons.jsx";
import Sheet from "./Sheet.jsx";

// Who you are: photo, name and username. (How the app works lives in Settings.)
export default function EditProfile({ onClose }) {
  const profile = useStore((st) => st.profile);
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username || "");
  const [photo, setPhoto] = useState(profile.photo || "");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const okName = /^[a-z0-9._]{3,20}$/.test(username) || username === "";
  const save = async () => {
    setSaving(true);
    const problem = await saveProfile({ name: name.trim(), username, photo });
    setSaving(false);
    if (problem) { setErr(problem); return; }
    haptic("success");
    onClose();
  };

  const pick = async (file) => {
    if (!file) return;
    try {
      // Shrink to a 256 px square so it stays tiny on the phone.
      const bmp = await createImageBitmap(file);
      const side = Math.min(bmp.width, bmp.height);
      const c = document.createElement("canvas");
      c.width = c.height = 256;
      c.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 256, 256);
      setPhoto(c.toDataURL("image/jpeg", 0.85));
      setErr("");
    } catch { setErr("That photo couldn't be opened. Try a different one."); }
  };

  return (
    <Sheet title="Edit profile" onClose={onClose} tall
      foot={<button className="btn accent wide" disabled={!okName || !name.trim() || saving} onClick={save}>{saving ? "Saving…" : "Save profile"}</button>}>
      <div className="edit-photo">
        <Avatar name={name || "?"} photo={photo} size={96} />
        <label className="btn panel small"><IconImage size={18} /> {photo ? "Change photo" : "Add photo"}
          <input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {photo && <button className="text-btn danger" onClick={() => setPhoto("")}>Remove</button>}
      </div>
      {err && <p className="small" style={{ color: "var(--red)" }}>{err}</p>}
      <div className="form">
        <label>Name<input value={name} onChange={(e) => setName(e.target.value.slice(0, 40))} placeholder="Your name" /></label>
        <label>Username
          <input value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/\s/g, "").slice(0, 20))} placeholder="e.g. jordan.lifts" autoCapitalize="none" autoCorrect="off" />
          <small className={okName ? "muted" : ""} style={okName ? {} : { color: "var(--red)" }}>
            {okName ? "Friends find you by this." : "3 to 20 characters: letters, numbers, dots or underscores."}
          </small>
        </label>
      </div>
    </Sheet>
  );
}
