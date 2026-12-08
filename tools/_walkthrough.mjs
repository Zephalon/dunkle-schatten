// The way through the game for the playthrough test (tools/_playthrough.mjs),
// worked out against the ported code: what a player does, in order.
//
// A step is [action, arguments..., expectations]. Actions: go (over the map
// and through doors), through, talk, look, use, open, take, useWith, give,
// followMap, wait. Expectations: room, day, has (items by name), says (part
// of a line spoken during the step), task (what the notebook asks for after
// the step, src/engine/plus/tasks.ts), ended; `answers` picks dialog options
// (index per choice, the first one otherwise; a text picks the option that
// begins with it, wherever Spiel+ has moved it).
export default [
  // ---- Day 1: tools and nails for the youth centre -------------------------
  // Karsten wakes up, is sent off by mother and stands in front of the town map.
  ["wait", { room: "Karte", day: 1 }],
  ["go", "JZ", { says: "Werkzeug", task: "werkzeug" }],
  ["go", "Küche"],
  ["through", 100, { room: "Zimmer" }],
  ["take", "Werkzeugkasten", { has: ["Werkzeugkasten"] }],
  ["go", "JZ", { says: "Nägel", task: "naegel-suchen" }],
  ["go", "Kiosk"],
  ["talk", "Karl"],
  ["go", "Laden"],
  ["talk", "Herr Hajem"],
  ["go", "JZ", { says: "Zwölf Mark", task: "geld-vater" }],
  ["go", "Wohnzimmer"],
  // Father refuses, mother sends Karsten to bed; the next morning nobody is home.
  ["talk", "Vater", { day: 2, room: "Küche", has: ["Zettel"], task: "joerg" }],
  // ---- Day 2: money, nails, a drill ----------------------------------------
  ["go", "Straße"],
  ["use", 100, { says: "Hausarrest" }],
  ["go", "Kiosk"],
  ["talk", "Karl", { has: ["Schlüsselbund"], task: "schluessel-bringen" }],
  ["go", "Straße", { says: "Riesendusel", task: "geld-mutter" }],
  ["go", "Küche"],
  ["talk", "Mutter", { has: ["Geld"] }],
  // In the shop Frank makes trouble; Karsten owns up to knowing him and gets the nails.
  ["go", "Laden", { answers: [2], has: ["Nägel"], task: "naegel-bringen" }],
  ["go", "JZ", { says: "Bohrer" }],
  ["go", "Ralf"],
  ["talk", "Ralf", { task: "bohrer" }],
  ["go", "Bogenstraße"],
  ["use", "Klingel", { has: ["Bohrmaschine"], answers: ["Und im Verein?", "Was machst Du eigentlich"] }],
  ["go", "JZ", { says: "Ein Bohrer", task: "abend-mutter" }],
  ["go", "Küche", { says: "Schwester" }],
  ["go", "Wohnzimmer"],
  // The texts are Karsten's follow-ups of Spiel+; without it no option begins with them.
  ["talk", "Vater", { says: "Mutti los", answers: ["Mutti sagt, in der Firma", "Hast Du Angst um deinen Job?", "Lauter Zahlen!"] }],
  ["go", "Zimmer", { day: 3 }],
  // ---- Day 3: the light organ, the wall, the fire --------------------------
  ["go", "Straße"],
  ["use", 100],
  ["talk", "Jörg", { answers: ["Hast Du dich wenigstens"] }],
  ["go", "Ralf"],
  ["talk", "Ralf", { has: ["Lichtorgel"] }],
  ["go", "JZ", { says: "Surprise", task: "anruf" }],
  // Nobody is at home, but a call was noted: Tom waits at the Monopol.
  ["go", "Wohnzimmer"],
  ["go", "Monopol"],
  ["talk", "Tom", { task: "becker" }],
  ["go", "Schule"],
  ["talk", "Herr Becker", { says: "Farbe", task: "brand" }],
  // In the evening Sefa's house has burnt.
  ["go", "Brand", { says: "Krieg", task: "krankenhaus" }],
  ["go", "Krankenhaus"],
  ["talk", "Krankenschwester", { task: "bett-drei" }],
  // Nobody to ring up in the original; with Spiel+ Karsten has promised Tom a call.
  ["go", "Wohnzimmer"],
  ["use", "Telefon"],
  ["go", "Zimmer"],
  ["use", "Bett", { day: 4 }],
  // ---- Day 4: Sefa, the gang, the spray cans, Mike -------------------------
  ["go", "Laden"],
  ["talk", "Herr Hajem", { has: ["Süßigkeiten"] }],
  ["go", "Kiosk"],
  ["talk", "Karl", { has: ["Sportmagazin"] }],
  ["go", "Krankenhaus"],
  ["talk", "Sefa", { has: ["Schlüsselanhänger"], task: "joerg-lehre" }],
  ["go", "Straße"],
  ["use", 100, { room: "Jörg" }],
  ["talk", "Jörg", { says: "Lehrstelle", answers: ["Woher hat der Stauf"] }],
  // At the Monopol Frank's friends pick a quarrel; standing up to them wins the room over.
  ["go", "Monopol", { answers: [2], task: "werkstatt" }],
  ["go", "Werkstatt"],
  ["go", "Schule"],
  ["talk", "Herr Becker", { task: "strubick" }],
  // Three errands at the garage: Herr Strubick, Jörg, and Herr Strubick again with the paint.
  ["go", "Werkstatt", { task: "farbe" }],
  ["go", "Werkstatt"],
  ["go", "Werkstatt", { has: ["Sprühdosen"], task: "mauer" }],
  ["go", "Schule"],
  ["look", "Mauer", { room: "Mauer" }],
  ["use", "Sprühdosen", { task: "schulhof" }],
  ["look", "Schulhof", { has: ["HiFi-Verstärker"] }],
  ["go", "JZ", { says: "Hi, Klaus", task: "mike" }],
  ["go", "Monopol"],
  ["talk", "Mike"],
  ["go", "Ruine"],
  ["through", "Eingang", { room: "In der Ruine" }],
  ["take", "Kiste", { has: ["Holzkiste"], task: "kiste-becker" }],
  ["go", "Schule"],
  ["give", "Holzkiste", "Herr Becker"],
  // At home Mike talks with father; the night passes and Frank rings up in the morning.
  ["go", "Wohnzimmer", { day: 5, says: "Frank Stauf" }],
  // ---- Day 5: Frank's map, the shed, the party -----------------------------
  ["go", "Monopol"],
  // Frank only goes on once Karsten promises to stay calm.
  ["talk", "Frank", { answers: ["Wie bist Du da überhaupt", "Weiß deine Mutter", "Okay, ich versprechs."], has: ["Schlüssel"] }],
  ["talk", "Anja", { has: ["Kugelschreiber"], task: "karte" }],
  ["give", "Kugelschreiber", "Frank"],
  ["give", "Zettel", "Frank", { has: ["Landkarte", "Schlüssel"], task: "wald" }],
  // What the shed will need: the torch from the drawer and mother's rubber gloves.
  // The notebook only asks for them in the shed; fetched before, their tasks are passed there.
  ["go", "Zimmer"],
  ["open", "Schublade"],
  ["look", "Schublade", { has: ["Lampe"] }],
  // Mother stands in front of the sink; after a word with her Karsten is sent out and she leaves the kitchen.
  ["go", "Küche"],
  ["talk", "Mutter", { room: "Karte" }],
  ["go", "Küche"],
  ["look", "Spüle", { has: ["Gummihandschuhe"] }],
  ["go", "Ruine"],
  ["followMap", "Wald", { room: "Wald" }],
  ["useWith", "Schlüssel", "Tür", { room: "Schuppen", task: "lampe-probieren" }],
  ["useWith", "Lampe", "Traktor", { says: "Batterien", task: "batterie" }],
  ["go", "Kiosk"],
  ["talk", "Karl", { has: ["Batterie"], answers: ["Sie sitzen doch auch"] }],
  ["useWith", "Lampe", "Batterie", { task: "licht" }],
  ["go", "Schuppen"],
  ["useWith", "Lampe", "Traktor", { says: "Glas", task: "glas" }],
  ["useWith", "Gummihandschuhe", "Glas", { has: ["Buttersäure"] }],
  // The youth centre opens: the finale plays by itself to the end of the game.
  ["go", "JZ", { says: "FAIRSTÄNDNIS", ended: true, task: null }],
];
