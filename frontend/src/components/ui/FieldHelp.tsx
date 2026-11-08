import { fieldHelp, shouldShowFieldHelp, type HelpField } from "../../lib/field-help";
export function FieldHelp({ field, id }: { field: HelpField; id?: string }) {
  if (!shouldShowFieldHelp(field)) return null;
  return (
    <small id={id} className="field-help">
      {fieldHelp(field)}
    </small>
  );
}
