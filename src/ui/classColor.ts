/**
 * A colour for each class, by the end of its id: the band of the character card on the build screen
 * and the head of the sheet. White is written on them, so each is dark enough to read it
 * (`classColor.test.ts`). A class of another book with the name of one of these and something more
 * (`artificer-2`) takes the colour of its name; a class the table does not know, or none, a slate.
 */
export const CLASS_COLORS: Record<string, string> = {
  artificer: "#82622b", // marrone
  barbarian: "#a33a30", // rosso scuro
  bard: "#a8457a", // viola
  cleric: "#7a651f", // oliva scuro
  druid: "#457335", // verde bosco
  fighter: "#5b6472", // grigio ardesia
  monk: "#29736e", // teal
  paladin: "#8f5710", // arancio bruciato
  ranger: "#3a734a", // verde scuro
  rogue: "#454a57", // grigio antracite
  sorcerer: "#a74f2c", // ruggine
  warlock: "#6a4a9a", // viola scuro
  wizard: "#3b6ba3", // blu
  mage: "#3b6ba3", // GV10 - blu
  priest: "#7a651f", // GV10 - oliva scuro
  assassino: "#1f2937", // GV10 - nero antracite
  barbaro: "#a33a30", // GV10 - rosso scuro
  bardo: "#a8457a", // GV10 - viola
  druido: "#457335", // GV10 - verde bosco
  magewar: "#be185d", // GV10 - magenta guerra
  monaco: "#29736e", // GV10 - teal
  paladino: "#8f5710", // GV10 - arancio bruciato
  sciamano: "#78350f", // GV10 - terra bruciata
  specialista: "#475569", // GV10 - ardesia tecnica
};

export const NO_CLASS_COLOR = "#4a5468"; // grigio ardesia

export function classColor(classId: string | undefined): string {
  const slug = classId?.split("/").pop() ?? "";
  return CLASS_COLORS[slug] ?? CLASS_COLORS[slug.split("-")[0] ?? ""] ?? NO_CLASS_COLOR;
}
