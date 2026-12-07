import React, { useState } from "react";
import { Input } from "@/components/ui/input";

interface NumericInputProps {
  value: number | null;
  onValueChange: (val: number | null) => void;
  allowNull?: boolean;
  min?: number;
  step?: string;
  placeholder?: string;
  className?: string;
}

export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onValueChange,
  allowNull = false,
  min = 0,
  step,
  placeholder,
  className,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState("");

  const displayValue = isFocused ? draft : value == null ? "" : String(value);

  return (
    <Input
      type="number"
      min={min}
      step={step}
      value={displayValue}
      placeholder={placeholder}
      className={className}
      onFocus={() => {
        setDraft(value == null ? "" : String(value));
        setIsFocused(true);
      }}
      onBlur={() => {
        setIsFocused(false);
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === "") {
          onValueChange(allowNull ? null : 0);
          return;
        }
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) {
          onValueChange(parsed);
        }
      }}
    />
  );
};
