// Spiel+: where the scenes of the text files (`[Szene name]`) come into the
// game. A scene hangs at dialogs of its room: it is spoken instead of them,
// behind one of them or before it, so the room modules stay as they are. When
// it is due, the scene says itself (its days and its condition in words).
// Several scenes may hang at one dialog: of those spoken instead the first one
// due counts, those before and behind are all spoken, in the order below.
import type { DialogSegment } from "../data";

/** A scene as `npm run texts:build` writes it. */
export type Scene = { segments: DialogSegment[]; days?: number[]; when?: string };

type Hook = { room: string; scene: string } & ({ instead: readonly number[] } | { after: readonly number[] } | { before: readonly number[] });

const HOOKS: readonly Hook[] = [
  // Wohnzimmer, "Benutze Telefon": instead of "Keinen Schimmer, wen ich jetzt anrufen könnte." (dialogs 5..7).
  // The evening of the fire has its own call; a call on day 4 comes too late for Tom to see Herr Becker that day.
  ...["tom-anruf-abend", "tom-anruf", "tom-anruf-spaet"].map((scene) => ({ room: "room-03", scene, instead: [5, 6, 7] })),
  // Wohnzimmer, the evening with Mike (dialog 14): father speaks of the slap before Karsten goes to bed.
  { room: "room-03", scene: "ohrfeige", after: [14] },
  // Schule: Herr Becker tells of Tom's visit at the end of whichever of his talks of day 4 comes first.
  { room: "room-10", scene: "becker-tom", after: [4, 9, 11] },
  // Finale, back from the stage (F1, dialog 6): those Karsten has invited are there, before the crowd calls for the band.
  // Behind the dialog nothing can hang: its last page hands over to the next room.
  ...["finale-sefa", "finale-ralf", "finale-gruppe", "finale-hakan", "finale-hakan-joerg", "finale-frank"].map((scene) => ({ room: "room-26", scene, before: [6] })),
];

const dialogsOf = (hook: Hook) => ("after" in hook ? hook.after : "before" in hook ? hook.before : hook.instead);

/** The scenes that hang at dialog `n` of `room` and how, in their order. */
export const hooksAt = (room: string, n: number): Hook[] => HOOKS.filter((hook) => hook.room === room && dialogsOf(hook).includes(n));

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
