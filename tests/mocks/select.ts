/**
 * Double de `@/components/ui/select` pour les tests jsdom : un `<select>` natif.
 *
 * Le Select Radix s'ouvre au pointeur (capture, `scrollIntoView`), que jsdom
 * n'implémente pas. Ce double garde le contrat utile aux tests : rôle
 * `combobox`, `id` et `aria-label` repris du `SelectTrigger`, une `<option>`
 * par `SelectItem`, et `onValueChange` sur `fireEvent.change`.
 *
 * Écrit sans JSX : `tests/` et `src/` ne compilent pas le JSX de la même façon.
 *
 * Usage : `vi.mock("@/components/ui/select", () => import("<…>/tests/mocks/select"));`
 */
import { Children, createElement, Fragment, isValidElement, type ReactNode } from "react";

interface TriggerProps {
  id?: string;
  "aria-label"?: string;
}

export function Select({
  value,
  onValueChange,
  disabled,
  children,
}: {
  value?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  children?: ReactNode;
}) {
  let trigger: TriggerProps = {};
  Children.forEach(children, (child) => {
    if (isValidElement<TriggerProps>(child) && child.type === SelectTrigger) trigger = child.props;
  });
  return createElement(
    "select",
    { id: trigger.id, "aria-label": trigger["aria-label"], value, disabled, onChange: (e: { target: { value: string } }) => onValueChange?.(e.target.value) },
    children,
  );
}

export function SelectTrigger(_props: TriggerProps & { children?: ReactNode; className?: string; size?: string }) {
  return null;
}

export function SelectValue(_props: { placeholder?: ReactNode }) {
  return null;
}

export function SelectContent({ children }: { children?: ReactNode; className?: string }) {
  return createElement(Fragment, null, children);
}

export function SelectGroup({ children }: { children?: ReactNode }) {
  return createElement(Fragment, null, children);
}

export function SelectLabel({ children }: { children?: ReactNode }) {
  return createElement("option", { disabled: true }, children);
}

export function SelectItem({ value, children, disabled }: { value: string; children?: ReactNode; disabled?: boolean; className?: string }) {
  return createElement("option", { value, disabled }, children);
}

export function SelectSeparator() {
  return null;
}
