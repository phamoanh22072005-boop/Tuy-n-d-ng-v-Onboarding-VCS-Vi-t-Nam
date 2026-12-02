import { useEffect, useState, type ComponentPropsWithRef } from "react";
import { numberInputText, numberInputValue } from "../../lib/number-input";

type Props = Omit<ComponentPropsWithRef<"input">, "type" | "value" | "onChange"> & {
  value: number | null | undefined;
  onValueChange: (value: number | undefined) => void;
};

/** Keep grouping in the display while forms and APIs receive a number. */
export function NumberInput({ value, onValueChange, ...props }: Props) {
  const [text, setText] = useState(() => numberInputText(value));
  useEffect(() => {
    setText((current) =>
      numberInputValue(current) === (value ?? undefined)
        ? current
        : numberInputText(value),
    );
  }, [value]);
  return (
    <input
      {...props}
      type="text"
      inputMode="decimal"
      value={text}
      onChange={(event) => {
        const input = event.currentTarget;
        const raw = input.value.replace(/,/g, "");
        if (!/^-?\d*(\.\d*)?$/.test(raw)) return;
        const beforeCaret = input.value
          .slice(0, input.selectionStart ?? input.value.length)
          .replace(/,/g, "").length;
        const formatted = numberInputText(raw);
        setText(formatted);
        onValueChange(numberInputValue(raw));
        requestAnimationFrame(() => {
          if (document.activeElement !== input) return;
          let caret = 0,
            count = 0;
          while (caret < formatted.length && count < beforeCaret) {
            if (formatted[caret] !== ",") count++;
            caret++;
          }
          input.setSelectionRange(caret, caret);
        });
      }}
    />
  );
}
