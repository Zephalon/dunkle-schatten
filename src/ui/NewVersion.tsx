// The board of the frame that shows while a new version of the remake waits
// (src/ui/update.ts): what is new in it from CHANGELOG.md in an overlay, and
// the key that loads it (tools/docs/remake/KONZEPT.md, "Offline und neue Versionen").
import type { Font } from "./BitmapText";
import { Key, Overlay, Panel, confirmReload } from "./FrameParts";
import { useUpdate } from "./update";

export const NEW_VERSION_ID = "ds-update";
export const NEWS_ID = "ds-news";

export function NewVersion({ font }: { font: Font }) {
  const update = useUpdate();
  if (!update) return null;
  const { apply, news } = update;
  const load = <Key font={font} label="Jetzt laden" hint="Lädt die Seite mit der neuen Version des Remakes neu" onClick={() => confirmReload("Die neue Version laden?") && apply()} />;
  return (
    <Panel font={font} title="Neue Version" id={NEW_VERSION_ID}>
      {news && (
        <Overlay font={font} label="Was ist neu" title={`Neu in Version ${news.version}`} id={NEWS_ID} hint="Was sich mit der neuen Version ändert">
          <ul className="ds-note ds-news">
            {news.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {load}
        </Overlay>
      )}
      {load}
    </Panel>
  );
}
