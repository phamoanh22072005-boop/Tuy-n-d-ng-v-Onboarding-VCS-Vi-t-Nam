import { FieldHelp } from "../../../components/ui/FieldHelp";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  probationReportSchema,
  type ProbationReportInput,
  type ProbationReportDraft,
} from "../../../shared/domain";
export function ProbationReportForm({
  busy,
  onSubmit,
}: {
  busy: boolean;
  onSubmit: (data: ProbationReportDraft) => Promise<boolean>;
}) {
  const form = useForm<ProbationReportInput, unknown, ProbationReportDraft>({
    resolver: zodResolver(probationReportSchema),
    defaultValues: { results: "", difficulties: "", proposals: "" },
  });
  return (
    <form
      className="probation-form"
      onSubmit={form.handleSubmit(async (data) => {
        if (await onSubmit(data)) form.reset();
      })}
    >
      {(
        [
          ["results", "Kết quả công việc"],
          ["difficulties", "Khó khăn / vướng mắc"],
          ["proposals", "Đề xuất hỗ trợ"],
        ] as const
      ).map(([key, label]) => (
        <label key={key}>
          <span>
            {label}
            {key === "results" && <em> *</em>}
          </span>
          <>
            <textarea
              rows={3}
              maxLength={key === "results" ? 4000 : 2000}
              disabled={busy}
              {...form.register(key)}
            />
            <FieldHelp field={{ type: "textarea", key: key, label: label }} />
          </>
          {form.formState.errors[key] && (
            <small className="field-error">{form.formState.errors[key]?.message}</small>
          )}
        </label>
      ))}
      <label className="checkbox-label">
        <>
          <input type="checkbox" required disabled={busy} />
        </>
        Tôi đã kiểm tra nội dung báo cáo và xác nhận gửi. Báo cáo đã nộp được giữ trong
        lịch sử.
      </label>
      <button className="btn primary" disabled={busy} type="submit">
        Gửi báo cáo hội nhập
      </button>
    </form>
  );
}
