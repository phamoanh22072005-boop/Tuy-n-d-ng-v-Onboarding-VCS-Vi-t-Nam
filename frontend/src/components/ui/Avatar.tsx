export const shortName = (name: string) =>
  name
    .split(" ")
    .slice(-2)
    .map((s) => s[0])
    .join("");

export const colorFor = (name: string) =>
  ["blue", "purple", "orange", "teal"][name.charCodeAt(0) % 4];

export function Avatar({ name, size = "" }: { name: string; size?: string }) {
  return <span className={`avatar ${colorFor(name)} ${size}`}>{shortName(name)}</span>;
}
