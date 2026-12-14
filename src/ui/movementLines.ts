import type { Sense } from "../data/schema";
import type { Movement, MovementSpeed } from "../engine/movement";
import { type UiKey, ui } from "../i18n/ui";
import { distance, metricUnits } from "../i18n/units";

/**
 * The speeds other than walking and the senses as `[name, value]` pairs: "Climb", "30 ft (half
 * speed)". `givenOnly` leaves out the climbing and swimming that everyone has at half speed.
 */
export function movementLines(
  movement: Movement,
  senses: Partial<Record<Sense, number>>,
  givenOnly = false,
  /** When false, distances are shown in feet even if the user prefers metric units (G.V. point-buy). */
  metric = metricUnits.value,
  /** When true the values are already in squares (G.V. point-buy): shown as-is with "sq". */
  squares = false,
): [string, string][] {
  const show = (feet: number) => (squares ? `${feet}` : distance(feet, metric));
  const speeds = (["climb", "swim", "fly", "burrow"] as const).flatMap((mode) => {
    const speed = movement[mode];
    if (!speed || (givenOnly && speed.half)) return [];
    const half = speed.half ? ` (${ui("sheet.move.half")})` : "";
    return [
      [ui(`sheet.move.${mode}` as UiKey), `${show(speed.feet)}${half}`] as [string, string],
    ];
  });
  // G.V. punto-buy: correre (+2) e strisciare (−3) sono voci proprie, senza dimezzamento.
  const extras = (["run", "crawl"] as const).flatMap((mode) => {
    const speed = (movement as Record<string, MovementSpeed | undefined>)[mode];
    if (!speed) return [];
    return [[ui(`sheet.move.${mode}` as UiKey), show(speed.feet)] as [string, string]];
  });
  const sensed = (["darkvision", "blindsight", "tremorsense", "truesight"] as const).flatMap(
    (sense) => {
      const range = senses[sense];
      return range
        ? [[ui(`sheet.sense.${sense}` as UiKey), show(range)] as [string, string]]
        : [];
    },
  );
  return [...speeds, ...extras, ...sensed];
}
