// Small shared components built on unstyled Radix primitives. All styling is ours (app.css).
// SPDX-License-Identifier: GPL-3.0-or-later
import { Check, CircleAlert } from "lucide-react";
import { Dialog as RDialog, RadioGroup, Switch as RSwitch } from "radix-ui";
import type { ReactNode } from "react";

export function Dialog(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  /** Dialogs that must be answered (promotion) cannot be closed by clicking outside. */
  modal?: "strict";
}) {
  return (
    <RDialog.Root open={props.open} onOpenChange={props.onOpenChange}>
      <RDialog.Portal>
        <RDialog.Overlay className="dialog-scrim" />
        <RDialog.Content
          className="dialog"
          {...(props.modal === "strict"
            ? {
                onPointerDownOutside: (e: Event) => e.preventDefault(),
                onInteractOutside: (e: Event) => e.preventDefault(),
              }
            : {})}
          {...(props.description ? {} : { "aria-describedby": undefined })}
        >
          <RDialog.Title asChild>
            <h2>{props.title}</h2>
          </RDialog.Title>
          {props.description && (
            <RDialog.Description asChild>
              <div>{props.description}</div>
            </RDialog.Description>
          )}
          {props.children}
          {props.actions && (
            <div className="dialog-actions">{props.actions}</div>
          )}
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}

export function Confirm(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  destructive?: boolean;
}) {
  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={props.title}
      description={props.body}
      actions={
        <>
          <button
            type="button"
            className="btn"
            onClick={() => props.onOpenChange(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            className={
              props.destructive ? "btn btn-danger solid" : "btn btn-primary"
            }
            onClick={() => {
              props.onConfirm();
              props.onOpenChange(false);
            }}
          >
            {props.confirmLabel}
          </button>
        </>
      }
    />
  );
}

export interface Option<T extends string> {
  readonly value: T;
  readonly label: ReactNode;
  readonly sub?: ReactNode;
  readonly icon?: ReactNode;
  readonly disabled?: boolean;
}

/** One choice from a few: big squares, the chosen one filled navy with a check mark. */
export function Choice<T extends string>(props: {
  legend: string;
  value: T;
  onChange: (v: T) => void;
  options: readonly Option<T>[];
  cards?: boolean;
  help?: ReactNode;
  hideLegend?: boolean;
}) {
  const id = `choice-${props.legend.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className="field">
      <span
        id={id}
        className={props.hideLegend ? "visually-hidden" : "field-label"}
      >
        {props.legend}
      </span>
      {props.help && <span className="field-help">{props.help}</span>}
      <RadioGroup.Root
        className={`segmented${props.cards ? " cards" : ""}`}
        value={props.value}
        onValueChange={(v) => props.onChange(v as T)}
        aria-labelledby={id}
        orientation="horizontal"
      >
        {props.options.map((o) => (
          <RadioGroup.Item
            key={o.value}
            value={o.value}
            disabled={o.disabled ?? false}
          >
            {props.cards ? (
              <>
                <span className="row" style={{ gap: 8 }}>
                  {o.value === props.value && (
                    <Check className="check-mark" aria-hidden="true" />
                  )}
                  {o.icon}
                  <span>{o.label}</span>
                </span>
                {o.sub && <span className="seg-sub">{o.sub}</span>}
              </>
            ) : (
              <>
                {o.value === props.value && (
                  <Check className="check-mark" aria-hidden="true" />
                )}
                {o.icon}
                <span>
                  {o.label}
                  {o.sub && <span className="seg-sub">{o.sub}</span>}
                </span>
              </>
            )}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  );
}

export function Switch(props: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  help?: string;
}) {
  const id = `sw-${props.label.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className="field">
      <div className="switch-row">
        <RSwitch.Root
          id={id}
          className="switch"
          checked={props.checked}
          onCheckedChange={props.onChange}
        >
          <RSwitch.Thumb className="switch-thumb" />
        </RSwitch.Root>
        <label htmlFor={id} className="field-label">
          {props.label}: {props.checked ? "on" : "off"}
        </label>
      </div>
      {props.help && <span className="field-help">{props.help}</span>}
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p className="error-text" role="alert">
      <CircleAlert size={18} aria-hidden="true" />
      {children}
    </p>
  );
}

export function SampleTag() {
  return <span className="tag sample">Sample</span>;
}
