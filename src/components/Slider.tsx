import { Field, Input, Label } from "@headlessui/react";
import clsx from "clsx";
import { CSSProperties, ReactNode } from "react";

import { hueColor, hueLinearGradient } from "@/utils/color";

export const Slider = ({
  label,
  value,
  setValue,
  min,
  max,
  step,
  clsField,
  clsLabel,
  clsInput,
  clsOutput,
  styleInput,
}: {
  label: ReactNode;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  clsField?: string;
  clsLabel?: string;
  clsInput?: string;
  clsOutput?: string;
  styleInput?: CSSProperties;
  setValue: (x: number) => void;
}) => (
  <Field className={clsField}>
    <Label className={clsLabel}>{label}</Label>
    <Input
      className={clsInput}
      style={styleInput}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(evt) => {
        setValue(parseFloat(evt.target.value));
      }}
    />
    <output className={clsOutput}>{value}</output>
  </Field>
);

/** A 0–360 hue slider whose track shows the hues. */
export const HueSlider = ({
  clsInput,
  ...props
}: Omit<Parameters<typeof Slider>[0], "min" | "max" | "step" | "label"> & {
  label?: ReactNode;
}) => (
  <Slider
    label="Hue"
    {...props}
    // Hues taken from a colour have decimals; the slider works in degrees.
    value={Math.round(props.value)}
    min={0}
    max={360}
    step={1}
    clsInput={clsx("hue-slider", clsInput)}
    styleInput={
      {
        "--track": hueLinearGradient,
        "--thumb": hueColor(props.value),
      } as CSSProperties
    }
  />
);
