import { employeeDocumentSlots, type Module, type RecordItem } from "../shared/domain";

export function exportCsv(rows: RecordItem[], config: Module) {
  const headers = [
    "Mã",
     ...config.columns.filter((k) => k !== "code").map((k) =>
      k === "status" ? "Trạng thái" : config.fields.find((f) => f.key === k)?.label || k,
    ),
  ];
  const values = [
    headers,
    ...rows.map((r) => [
      r.code,
       ...config.columns.filter((k) => k !== "code").map((k) =>
        k === "status" ? r.status : k === "submittedCount" && r.module === "employeeFiles"
          ? employeeDocumentSlots(r.data).filter((slot) => slot.document?.fileId).length
          : (r.data[`${k}Name`] ?? r.data[k] ?? ""),
      ),
    ]),
  ];
  const safe = (v: any) => {
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const blob = new Blob(
    ["\ufeff" + values.map((r) => r.map(safe).join(",")).join("\r\n")],
    { type: "text/csv;charset=utf-8" },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `vcs-${config.key}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
