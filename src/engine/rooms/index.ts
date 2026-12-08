// Ported room modules, keyed by room index (logic/rooms.json).
// A room without an entry still works with its data and the default handlers.

import type { RoomModule } from "../engine";
import { bogenstrasse } from "./bogenstrasse";
import { brand } from "./brand";
import { f1, f2, f3 } from "./finale";
import { inDerRuine } from "./inDerRuine";
import { joerg } from "./joerg";
import { jz } from "./jz";
import { karte } from "./karte";
import { kiosk } from "./kiosk";
import { krankenhaus } from "./krankenhaus";
import { kueche } from "./kueche";
import { laden } from "./laden";
import { mauer } from "./mauer";
import { monopol } from "./monopol";
import { ralf } from "./ralf";
import { ruine } from "./ruine";
import { schule } from "./schule";
import { schuppen } from "./schuppen";
import { stammtisch } from "./stammtisch";
import { strasse } from "./strasse";
import { labyrinth, wald } from "./wald";
import { werkstatt } from "./werkstatt";
import { wohnzimmer } from "./wohnzimmer";
import { zimmer } from "./zimmer";

export const ROOM_MODULES: Record<number, RoomModule> = {
  1: karte,
  2: zimmer,
  3: kueche,
  4: wohnzimmer,
  5: ralf,
  6: strasse,
  7: joerg,
  8: jz,
  9: laden,
  10: monopol,
  11: schule,
  12: mauer,
  13: werkstatt,
  14: bogenstrasse,
  15: brand,
  16: krankenhaus,
  17: kiosk,
  18: ruine,
  19: inDerRuine,
  21: schuppen,
  22: stammtisch,
  23: wald,
  24: jz,
  25: jz,
  26: jz,
  27: f1,
  28: f2,
  29: f3,
};

const MAZE_ROOMS = { first: 30, last: 59 } as const;
for (let room = MAZE_ROOMS.first; room <= MAZE_ROOMS.last; room++) ROOM_MODULES[room] = labyrinth;

export const START_ROOM = 2;
