import { updateCharacter } from "../../app/store";
import { ui } from "../../i18n/ui";
import type { Entry } from "../../data/schema";
import { ABILITY_ORDER } from "./AbilityBenefitStep";
import { buyFeat } from "../../engine/gv10/purchase";

/** Nomi delle caratteristiche come appaiono nell'HTML di Benefici.html → chiave inglese. */
const ABILITY_NAME_TO_KEY: Record<string, string> = {
  Forza: "str",
  Destrezza: "dex",
  Costituzione: "con",
  Intelligenza: "int",
  Saggezza: "wis",
  Carisma: "cha",
};

/** Sigle italiane delle caratteristiche, per il chip. */
const ABILITY_SHORT: Record<string, string> = {
  str: "FOR",
  dex: "DES",
  con: "COS",
  int: "INT",
  wis: "SAG",
  cha: "CAR",
};

/** Restituisce un beneficio di caratteristica comprato nello step 7 (rimborso PL). */
export function refundBoughtBenefit(
  selections: Record<string, unknown>,
  feats: string[],
  entryId: string,
  abilityKey: string
): { selections: Record<string, unknown>; feats: string[] } {
  const nextFeats = feats.filter((f) => f !== entryId);
  const key = `ability-benefit-bought:${abilityKey}`;
  const ids = (selections[key] as string[] | undefined) ?? [];
  const nextSelections = {
    ...selections,
    [key]: ids.filter((id) => id !== entryId),
  };
  return { selections: nextSelections, feats: nextFeats };
}

/** Riga di un beneficio di caratteristica nello step Punti Livello. */
export function AbilityBenefitRow({
  entry,
  offer,
  ch,
  c,
  sel,
  charSelectionForBuy,
  setCharSelectionForBuy,
}: {
  entry: Entry;
  offer: { id: string; category: string; cost: number; state: string; needs: { total?: number; inClass?: number } } | undefined;
  ch: { feats: string[]; selections: Record<string, unknown>; ruleset: string };
  c: { name: (id: string) => string; text: (id: string, field: string) => string | undefined };
  sel: Record<string, string[]>;
  charSelectionForBuy: Record<string, string>;
  setCharSelectionForBuy: (v: Record<string, string>) => void;
}) {
  const chars = (entry.data as { caratteristiche?: string[] }).caratteristiche ?? [];
  // Il beneficio è già preso gratis in una caratteristica (step 4)?
  const assignedAbilityFree = ABILITY_ORDER.find((a) => {
    const ids = sel[`ability-benefit:${a}`] as string[] | undefined;
    return ids?.includes(entry.id);
  });
  // È comprato nello step 7 (in feats ma non in selections gratis)?
  const assignedAbilityBought = ABILITY_ORDER.find((a) => {
    const ids = sel[`ability-benefit-bought:${a}`] as string[] | undefined;
    return ids?.includes(entry.id);
  });
  const isOwnedFree = offer?.state === "owned" && assignedAbilityFree !== undefined;
  const isOwnedBought = offer?.state === "owned" && assignedAbilityBought !== undefined;

  return (
    <li key={entry.id} class="gv-item">
      <span>
        <span class="gv-name">{c.name(entry.id)}</span>
        <span class="gv-meta">{chars.join(" / ")}</span>
      </span>
      <span class="gv-actions">
        {isOwnedFree || isOwnedBought ? (
          // Preso (gratis allo step 4 o comprato con PL): badge con caratteristica.
          <span
            class="gv-ability-badge"
            data-ability={isOwnedFree ? assignedAbilityFree! : assignedAbilityBought!}
            aria-hidden="true"
          >
            {ABILITY_SHORT[isOwnedFree ? assignedAbilityFree! : assignedAbilityBought!]}
          </span>
        ) : null}
        {isOwnedBought ? (
          // Comprato nello step 7: si può restituire (rimborso PL).
          <button type="button" class="secondary" onClick={() => {
            const result = refundBoughtBenefit(ch.selections, ch.feats, entry.id, assignedAbilityBought!);
            updateCharacter((d) => {
              d.selections = result.selections as Record<string, string[]>;
              d.feats = result.feats;
            });
          }}>
            {ui("gv10.refund")}
          </button>
        ) : null}
        {!isOwnedFree && !isOwnedBought ? (
          // Non ancora preso: scegli tra le caratteristiche coerenti e compra con 1 PL.
          <div class="gv-buy-row">
            <select
              class="gv-select"
              value={charSelectionForBuy[entry.id] ?? ""}
              onChange={(ev) => {
                const next = { ...charSelectionForBuy };
                const val = (ev.currentTarget as HTMLSelectElement).value;
                if (val) next[entry.id] = val;
                else delete next[entry.id];
                setCharSelectionForBuy(next);
              }}
            >
              <option value="">{ui("gv10.chooseAbility")}</option>
              {chars.map((char) => {
                const a = ABILITY_NAME_TO_KEY[char] ?? char.toLowerCase();
                return (
                  <option key={a} value={a}>
                    {c.name(`${ch.ruleset}:ability/${a}`)}
                  </option>
                );
              })}
            </select>
            <button
              type="button"
              disabled={
                !charSelectionForBuy[entry.id] ||
                offer?.state !== "available"
              }
              onClick={() => {
                const a = charSelectionForBuy[entry.id]!;
                updateCharacter((d) => buyFeat(d, entry.id));
                // Registra la caratteristica scelta (comprato nello step 7)
                const existing =
                  sel[`ability-benefit-bought:${a}`] ?? [];
                updateCharacter((d) => {
                  d.selections = {
                    ...d.selections,
                    [`ability-benefit-bought:${a}`]: [...existing, entry.id],
                  };
                });
              }}
            >
              {ui("gv10.buy")}
            </button>
          </div>
        ) : null}
      </span>
    </li>
  );
}
