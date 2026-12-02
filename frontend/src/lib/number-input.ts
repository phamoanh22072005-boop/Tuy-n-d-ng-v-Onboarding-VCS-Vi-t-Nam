export function numberInputText(value: string | number | null | undefined) {
  const [integer, fraction] = String(value ?? "")
    .replace(/,/g, "")
    .split(".");
  return (
    integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",") +
    (fraction === undefined ? "" : `.${fraction}`)
  );
}

export function numberInputValue(text: string): number | undefined {
  const raw = text.replace(/,/g, "");
  if (!/^-?\d*(\.\d*)?$/.test(raw) || !/\d/.test(raw)) return undefined;
  const value = Number(raw);
  return Number.isFinite(value) ? value : undefined;
}
