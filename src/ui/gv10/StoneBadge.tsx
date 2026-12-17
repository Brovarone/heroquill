import type { ComponentChildren, ComponentType } from "preact";
import "./StoneBadge.css";

export type StoneKind = "standard" | "move" | "minor" | "extended" | "maxStandard" | "fullRound" | "free" | "turn" | "day" | "immediateReaction" | "immediateInterrupt";
export type StoneState = "intact" | "cracked";

export interface StoneBadgeProps {
  /** Tipo di azione: sceglie il colore di pietra. */
  kind?: StoneKind;
  /** intact = intero e disponibile, cracked = usato/esaurito (mostra la crepa). */
  state?: StoneState;
  /** Lato dell'eventuale icona rispetto al testo. */
  side?: "left" | "right";
  /** Componente icona da affiancare al testo. */
  icon?: ComponentType;
  label?: string;
  children?: ComponentChildren;
  onClick?: () => void;
  className?: string;
  disabled?: boolean;
  ariaPressed?: boolean;
}

/** L'icona affiancata al testo, a sinistra o a destra. */
function StoneIcon({
  icon,
  side,
  wanted,
}: {
  icon: ComponentType;
  side: "left" | "right" | undefined;
  wanted: "left" | "right";
}) {
  if (side !== wanted) return null;
  const Icon = icon;
  return <span class="stone-badge__icon"><Icon /></span>;
}

export function StoneBadge({
  kind = "standard",
  state = "intact",
  side,
  icon,
  label,
  children,
  onClick,
  className,
  disabled,
  ariaPressed = state === "cracked",
}: StoneBadgeProps) {
  const Tag = onClick ? "button" : "span";
  return (
    <Tag
      {...(onClick ? { type: "button" } : {})}
      class={[
        "stone-badge",
        `stone-badge--${kind}`,
        `stone-badge--${state}`,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      disabled={disabled}
      aria-pressed={ariaPressed ? true : undefined}
      data-state={state}
      onClick={onClick}
    >
      {icon && <StoneIcon icon={icon} side={side} wanted="left" />}
      <span class="stone-badge__label">{children ?? label}</span>
      {icon && <StoneIcon icon={icon} side={side} wanted="right" />}
    </Tag>
  );
}

