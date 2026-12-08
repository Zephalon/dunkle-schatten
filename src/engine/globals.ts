// Default verb handlers from the global handler table (segment 1586).
// Each one is a port of the original function of the same name.

import { type Completion, type Engine, type HandlerFn, OBJECT, RESULT, VERB } from "./engine";

/** Index into Hotspot.replies used by a default handler. */
const REPLY = { USE: 1, LOOK: 2, TALK: 3, TAKE: 4 } as const;

const GLOBAL_DIALOG = {
  LOOK_NOTHING: ~0x10,
  TALK_TO_OWN_ITEM: ~0x4,
  TALK_NO_ANSWER: ~0x3,
  USE_OWN_ITEM: ~0x7,
  USE_NOTHING: ~0x6,
  GIVE_TO_THING: ~0x5,
  USE_WITH_THING: ~0x8,
  USE_THING_WITH_PERSON: ~0xc,
  GIVE_TO_PERSON: ~0xe,
  USE_PERSON_WITH_PERSON: ~0xf,
  TORCH_ALONE: ~0x16,
  TORCH_BY_DAY: ~0x15,
  TORCH_IN_THE_EVENING: ~0x21,
  LIGHT_ON_PERSON: ~0x18,
  LIGHT_ON_THING: ~0x17,
  LIGHT_ON_OWN_ITEM: ~0x19,
} as const;
const ITEM = { TORCH: 2, WORKING_TORCH: 3, BATTERY: 9 } as const;
/** The evening has begun (DS:0x270e, set by f_1586_06b1). */
const EVENING = 0x270e;
/** Global dialogs 0..2: answers to giving something to one of Karsten's own things. */
const GIVE_TO_OWN_ITEM = [0, 2] as const;
const CLASS_PERSON = 2;
/** Speaker slot the default answers bind to the person addressed (f_0cfd_1a8c). */
const ADDRESSED_SLOT = 9;
const ITEM_DESCRIPTIONS = 0x4000;
const ITEM_COUNT = 0x17;
/** Global dialogs 9..11, one is picked at random. */
const TAKE_REFUSALS = [9, 11] as const;

/** Shows the hotspot's own answer for this verb, if it has one. */
function reply(e: Engine, slot: number): boolean {
  // Spiel+ may have a new stage for this hotspot and verb, also where the original has no answer.
  if (e.variedReply(slot)) return true;
  const stream = e.replyStream(slot);
  if (!stream) return false;
  e.play(stream);
  return true;
}

/** Hover handler that only proposes a verb. */
const propose =
  (verb: number): HandlerFn =>
  (e) => {
    e.verb = verb;
    return 1;
  };

/** f_1586_0000: Karsten walks behind the exit, then the room changes. Anything the player does meanwhile cancels it. */
const leave: Completion = (e, interrupted) => {
  // The pointer is off while he walks out (f_0eb9_18f4); assumption: an interruption brings it back.
  if (interrupted) {
    e.showPointer();
    return 1;
  }
  e.hidePointer();
  const exit = e.object;
  e.verb = VERB.WALK_THROUGH;
  if (e.walkBehind(exit)) return 0;
  e.leaveThrough(exit);
  return 1;
};

/** f_1586_06b1: the story moves to the evening of the fire. */
export const startEvening = (e: Engine): void => {
  const m = e.mem;
  m.setAll([[0x270e, 1], [0x26fe, 10], [0x26ff, 0xc]]);
  for (const [addr, value] of [[0x26fb, 8], [0x2700, 0xe], [0x2703, 0x10], [0x2706, 0x12]] as const) {
    if (m.get(addr) !== 0) m.set(addr, value);
  }
  m.setAll([[0x2720, 0], [0x2717, 8], [0x272f, 0], [0x2729, 9]]);
};

export const GLOBAL_HANDLERS: Record<string, HandlerFn> = {
  // hover: default verb by class
  f_1586_0356: propose(VERB.LOOK),
  f_1586_03ce: propose(VERB.WALK_THROUGH), // door
  f_1586_040e: propose(VERB.WALK_THROUGH), // place on the map
  f_1586_041c: propose(VERB.USE),
  f_1586_042a: propose(VERB.TALK), // person

  // first object picked under "Benutze": openable things switch to Öffne / Schließe
  f_1586_0620: (e) => {
    e.verb = e.objectState(e.object) === 0 ? VERB.OPEN : VERB.CLOSE;
    return 5;
  },
  f_1586_03ea: (e) => {
    e.verb = e.objectState(e.object) === 0 ? VERB.OPEN : VERB.WALK_THROUGH;
    return 5;
  },
  f_1586_03dc: (e) => {
    e.verb = VERB.WALK_THROUGH;
    return 5;
  },
  // Nimm/Gib: own things are given to somebody, everything else is taken
  f_1586_04a3: (e) => {
    e.verb = e.hasItem(e.object) ? VERB.GIVE : VERB.TAKE;
    return 5;
  },

  // Öffne. Doors return 12 while their animation runs, everything else 1.
  f_1586_0364: (e) => {
    if (e.objectType(e.object) === OBJECT.DOOR) {
      e.setDoorOpen(e.object, true);
      return 12;
    }
    e.setSwitch(e.object, true);
    e.variedAct("open"); // Spiel+
    return 1;
  },

  // Schließe
  f_1586_0438: (e) => {
    if (e.objectType(e.object) === OBJECT.DOOR) {
      e.setDoorOpen(e.object, false);
      return 12;
    }
    e.setSwitch(e.object, false);
    e.variedAct("close"); // Spiel+
    return 1;
  },

  // Optionsmenü: the verb needs no object, the menu opens as its completion (f_0eb9_0489).
  f_0eb9_04bd: (e) => {
    e.completion = (engine, interrupted) => {
      if (interrupted) return 0;
      engine.openMenu();
      return 1;
    };
    return 9;
  },

  // Gehe durch. Registers the way out (f_1586_0000) as completion. A closed
  // door, or one about to fall shut, is opened first: the search runs again
  // with Öffne, whose wait code lets the completion follow the door animation.
  f_1586_02e9: (e) => {
    e.completion = leave;
    if (e.isClosingBehind(e.object) || e.objectState(e.object) === 0) {
      e.verb = VERB.OPEN;
      return RESULT.RETRY;
    }
    e.walkBehind(e.object);
    return 9;
  },

  // Gib ... an, without an own answer of the room
  f_1586_00d3: (e) => {
    if (e.variedWith("give")) return RESULT.DONE; // Spiel+: the one it is given to has something to say
    if (e.hasItem(e.second)) e.runDialog(~e.random(...GIVE_TO_OWN_ITEM));
    else if (e.sentence.secondClass === CLASS_PERSON) {
      e.call("f_0cfd_1a8c", ADDRESSED_SLOT, e.second); // the answer is spoken above that person
      e.runDialog(GLOBAL_DIALOG.GIVE_TO_PERSON);
    } else e.runDialog(GLOBAL_DIALOG.GIVE_TO_THING);
    return RESULT.DONE;
  },

  // Benutze ... mit, without an own answer of the room
  f_1586_02c3: (e) => {
    if (e.variedWith("useWith")) return RESULT.DONE; // Spiel+
    const { objectClass, secondClass } = e.sentence;
    if (secondClass !== CLASS_PERSON) e.runDialog(GLOBAL_DIALOG.USE_WITH_THING);
    else e.runDialog(objectClass === CLASS_PERSON ? GLOBAL_DIALOG.USE_PERSON_WITH_PERSON : GLOBAL_DIALOG.USE_THING_WITH_PERSON);
    return RESULT.DONE;
  },

  // Betrachte
  f_1586_0125: (e) => {
    if (!reply(e, REPLY.LOOK)) {
      const isItem = e.object > 0 && e.object < ITEM_COUNT;
      e.runDialog(isItem ? ~(e.object + ITEM_DESCRIPTIONS) : GLOBAL_DIALOG.LOOK_NOTHING);
    }
    return RESULT.DONE;
  },

  // Sprich mit
  f_1586_017c: (e) => {
    if (!reply(e, REPLY.TALK)) {
      e.runDialog(e.hasItem(e.object) ? GLOBAL_DIALOG.TALK_TO_OWN_ITEM : GLOBAL_DIALOG.TALK_NO_ANSWER);
    }
    return RESULT.DONE;
  },

  // Benutze
  f_1586_0273: (e) => {
    if (e.hasItem(e.object)) e.runDialog(GLOBAL_DIALOG.USE_OWN_ITEM);
    else if (!reply(e, REPLY.USE)) e.runDialog(GLOBAL_DIALOG.USE_NOTHING);
    return RESULT.DONE;
  },

  // Benutze Lampe mit Batterie (either way round): the torch that works
  f_1586_04c7: (e) => {
    e.removeItem(ITEM.BATTERY);
    e.removeItem(ITEM.TORCH);
    e.addItem(ITEM.WORKING_TORCH);
    return 1;
  },

  // Benutze Lampe, on its own
  f_1586_04e7: (e) => {
    e.runDialog(GLOBAL_DIALOG.TORCH_ALONE);
    return RESULT.DONE;
  },

  // Benutze Lampe (without batteries) mit anything
  f_1586_04f7: (e) => {
    e.runDialog(e.mem.get(EVENING) === 0 ? GLOBAL_DIALOG.TORCH_BY_DAY : GLOBAL_DIALOG.TORCH_IN_THE_EVENING);
    return RESULT.DONE;
  },

  // Benutze Lampe (with batteries) mit anything
  f_1586_0512: (e) => {
    if (e.hasItem(e.second)) e.runDialog(GLOBAL_DIALOG.LIGHT_ON_OWN_ITEM);
    else e.runDialog(e.sentence.secondClass === CLASS_PERSON ? GLOBAL_DIALOG.LIGHT_ON_PERSON : GLOBAL_DIALOG.LIGHT_ON_THING);
    return RESULT.DONE;
  },

  // Nimm: a visible item object is picked up, anything else is refused.
  f_1586_01cc: (e) => {
    if (reply(e, REPLY.TAKE)) return RESULT.DONE;
    const isItem = e.object < ITEM_COUNT;
    if (isItem && e.objectType(e.object) !== null && e.isObjectOn(e.object)) {
      e.hideObject(e.object);
      e.addItem(e.object);
    } else {
      e.runDialog(~e.random(...TAKE_REFUSALS));
    }
    return RESULT.DONE;
  },
};
