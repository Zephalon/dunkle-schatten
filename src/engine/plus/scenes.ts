// Spiel+: where the scenes of the text files (`[Szene name]`) come into the
// game. A scene hangs at dialogs of its room: it is spoken instead of them or
// behind one of them, so the room modules stay as they are. When it is due,
// the scene says itself (its days and its condition in words).
import type { DialogSegment } from "../data";

/** A scene as `npm run texts:build` writes it. */
export type Scene = { segments: DialogSegment[]; days?: number[]; when?: string };

type Hook = { room: string; scene: string } & ({ instead: readonly number[] } | { after: readonly number[] });

const HOOKS: readonly Hook[] = [
  // Wohnzimmer, "Benutze Telefon": instead of "Keinen Schimmer, wen ich jetzt anrufen könnte." (dialogs 5..7).
  { room: "room-03", scene: "tom-anruf", instead: [5, 6, 7] },
  // Wohnzimmer, the evening with Mike (dialog 14): father speaks of the slap before Karsten goes to bed.
  { room: "room-03", scene: "ohrfeige", after: [14] },
  // Schule: Herr Becker tells of Tom's visit at the end of whichever of his talks of day 4 comes first.
  { room: "room-10", scene: "becker-tom", after: [4, 9, 11] },
];

/** The scene and how it hangs at dialog `n` of `room`, if any. */
export const hookAt = (room: string, n: number): Hook | undefined =>
  HOOKS.find((hook) => hook.room === room && ("after" in hook ? hook.after : hook.instead).includes(n));

/** Every hook, for the self-check: each must name a scene the texts have. */
export const SCENE_HOOKS = HOOKS;

/** `first` with `then` behind it: where `first` ended, `then` begins. */
export function chained(first: readonly DialogSegment[], then: readonly DialogSegment[]): DialogSegment[] {
  const offset = first.length;
  return [
    ...first.map((segment) => ({ ...segment, next: segment.next.length ? [...segment.next] : [offset] })),
    ...then.map((segment) => ({ ...segment, next: segment.next.map((n) => n + offset) })),
  ];
}
