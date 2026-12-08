// The saved games the remake keeps beside the one of the original's options
// menu (tools/docs/remake/KONZEPT.md, "Sichern"): its slots, and the backup of the
// whole storage as a file.
import { useRef } from "react";
import type { Font } from "./BitmapText";
import { FrameText, INK, Key, Panel, clock } from "./FrameParts";
import { BACKUP_NAME, SLOTS, exportBackup, importBackup, type Slot, type SlotId, type Slots } from "./savegame";

/** Hands the backup to the browser as a file to keep. */
function download(): void {
  const url = URL.createObjectURL(new Blob([exportBackup()], { type: "application/json" }));
  Object.assign(document.createElement("a"), { href: url, download: BACKUP_NAME }).click();
  URL.revokeObjectURL(url);
}

const REFUSED = {
  unreadable: "Das ist keine Sicherung von Dunkle Schatten.",
  version: "Die Sicherung stammt von einer anderen Fassung des Spiels und lässt sich nicht lesen.",
} as const;

/** Reads a backup file; the page starts anew with what it held. */
async function restore(file: File): Promise<void> {
  if (!window.confirm("Die Sicherung ersetzt alle Spielstände und Einstellungen. Das Spiel beginnt danach neu. Fortfahren?")) return;
  const result = importBackup(await file.text());
  if (result === "done") window.location.reload();
  else window.alert(REFUSED[result]);
}

/** One slot: its small picture, what it holds, and the keys to fill and to load it. */
function SlotRow({ font, name, slot, auto, ready, onSave, onLoad }: {
  font: Font;
  name: string;
  slot: Slot | undefined;
  auto: boolean;
  ready: boolean;
  onSave: () => void;
  onLoad: () => void;
}) {
  return (
    <div className="ds-slot">
      <span className="ds-slot__shot" style={slot?.shot ? { backgroundImage: `url(${slot.shot})` } : undefined} />
      <div className="ds-slot__text">
        <FrameText font={font} text={name} colour={INK.muted} align="left" />
        <FrameText font={font} text={slot ? slot.room : "leer"} align="left" />
        {slot && <FrameText font={font} text={`Tag ${slot.day}, ${clock(slot.ticks)}`} colour={INK.muted} align="left" />}
      </div>
      <div className="ds-keys">
        {!auto && <Key font={font} label="Sichern" hint={`${name} sichern`} disabled={!ready} onClick={onSave} />}
        <Key font={font} label="Laden" hint={`${name} laden`} disabled={!slot || !ready} onClick={onLoad} />
      </div>
    </div>
  );
}

export function Saves({ font, slots, comfort, ready, onSave, onLoad }: {
  font: Font;
  slots: Slots;
  /** Without "Komfort" only the beginning of the day is kept. */
  comfort: boolean;
  /** False while the game can neither be saved nor take a saved game: before it begins, in the menu, while something is under way. */
  ready: boolean;
  onSave: (id: SlotId) => void;
  onLoad: (id: SlotId) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  return (
    <Panel font={font} title="Spielstände" open={false}>
      {SLOTS.filter((slot) => comfort || !slot.comfort).map(({ id, name, auto }) => (
        <SlotRow key={id} font={font} name={name} slot={slots[id]} auto={auto} ready={ready} onSave={() => onSave(id)} onLoad={() => onLoad(id)} />
      ))}
      <Key font={font} label="Als Datei sichern" hint="Alle Spielstände und Einstellungen als Datei; der Browser kann seinen Speicher löschen" onClick={download} />
      <Key font={font} label="Aus Datei laden" hint="Eine gesicherte Datei zurückspielen" onClick={() => picker.current?.click()} />
      <input
        ref={picker}
        className="ds-sr"
        type="file"
        accept="application/json,.json"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void restore(file);
        }}
      />
    </Panel>
  );
}
