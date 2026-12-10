import { test, expect } from "vitest";
import items from "../../../data/gv10/items.json";
import {
  type WeaponData,
  type ArmorData,
  weaponDamageLevel,
  weaponTxC,
  armorDamageReduction,
  armorReflexMalus,
  armorCaBonus,
  armorPowerMalus,
} from "./weapons";

const pack = items as { entries: Array<{ id: string; data: { weapon?: unknown; armor?: unknown } }> };

const entry = (id: string) => pack.entries.find((e) => e.id === id)!;

test("il pack armi/armature G.V. è caricato", () => {
  expect(pack.entries.length).toBeGreaterThan(0);
  expect(entry("gv10:item/spada-lunga")).toBeDefined();
  expect(entry("gv10:item/armatura-a-piastre")).toBeDefined();
});

test("danno spada lunga scala per livello (dati dal pack)", () => {
  const w = entry("gv10:item/spada-lunga").data as { weapon: WeaponData };
  expect(weaponDamageLevel(w.weapon, 1)).toBe(w.weapon.dmg1);
  expect(weaponDamageLevel(w.weapon, 2)).toBe(w.weapon.dmg1);
  expect(weaponDamageLevel(w.weapon, 3)).toBe(w.weapon.dmg3);
  expect(weaponDamageLevel(w.weapon, 5)).toBe(w.weapon.dmg3);
  expect(weaponDamageLevel(w.weapon, 6)).toBe(w.weapon.dmg6);
  expect(weaponDamageLevel(w.weapon, 8)).toBe(w.weapon.dmg6);
  expect(weaponDamageLevel(w.weapon, 9)).toBe(w.weapon.dmg9);
  expect(weaponDamageLevel(w.weapon, 20)).toBe(w.weapon.dmg9);
});

test("TXC arma (dati dal pack)", () => {
  const spada = entry("gv10:item/spada-lunga").data as { weapon: WeaponData };
  const arco = entry("gv10:item/arco-lungo").data as { weapon: WeaponData };
  const rip = entry("gv10:item/balestra-a-ripetizione").data as { weapon: WeaponData };
  expect(weaponTxC(spada.weapon)).toBe(spada.weapon.txc);
  expect(weaponTxC(arco.weapon)).toBe(arco.weapon.txc);
  expect(weaponTxC(rip.weapon)).toBe(rip.weapon.txc);
  expect(rip.weapon.extraAttacks).toBe(5);
});

test("armatura a piastre: RD, DR, CA, poteri (dati dal pack)", () => {
  const a = entry("gv10:item/armatura-a-piastre").data as { armor: ArmorData };
  expect(armorDamageReduction(a.armor)).toBe(a.armor.rd); // 8 danni - RD 2 = 6 fisici
  expect(armorReflexMalus(a.armor)).toBe(a.armor.dr);
  expect(armorCaBonus(a.armor)).toBe(a.armor.ca);
  expect(armorPowerMalus(a.armor)).toBe(a.armor.powers);
});

test("armatura completa e cuoio borchiata (dati dal pack)", () => {
  const completa = entry("gv10:item/armatura-completa").data as { armor: ArmorData };
  expect(armorDamageReduction(completa.armor)).toBe(3);
  expect(armorReflexMalus(completa.armor)).toBe(-4);
  expect(armorPowerMalus(completa.armor)).toBe(-15);
  const borchiata = entry("gv10:item/armatura-di-cuoio-borchiata").data as { armor: ArmorData };
  expect(armorDamageReduction(borchiata.armor)).toBe(1);
  expect(armorReflexMalus(borchiata.armor)).toBe(0);
});
