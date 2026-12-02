import { location, type RecordItem } from "../../../shared/domain";
import { money } from "../../../lib/format";
import {
  recruitmentColumns,
  reportCountingNote,
  reportInterviewNote,
  addCounts,
  reportDate,
  type PlanResult,
} from "./recruitment-report";

export interface PrintDocument {
  title: string;
  orientation: "portrait" | "landscape";
  html: string;
}
export const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!,
  );
const value = (text: unknown) =>
  escapeHtml(text === undefined || text === null || text === "" ? "……………………" : text);
const d = (text: unknown) => {
  const day = reportDate(text);
  return /^\d{4}-\d{2}-\d{2}$/.test(day)
    ? escapeHtml(day.split("-").reverse().join("/"))
    : value("");
};
const amount = (number: unknown) =>
  number === undefined || number === null || number === ""
    ? value("")
    : escapeHtml(money(number));
const row = (label: string, content: string) =>
  `<tr><th class="label">${escapeHtml(label)}</th><td>${content}</td></tr>`;
const table = (rows: string[]) =>
  `<table class="details"><tbody>${rows.join("")}</tbody></table>`;
const signatures = (
  labels = ["Người lập báo cáo", "Trưởng phòng phụ trách", "Ban lãnh đạo (nếu cần)"],
  alignRight = false,
) =>
  `<div class="signatures"${alignRight ? ' style="justify-content:flex-end"' : ""}>${labels.map((label) => `<div${alignRight ? ' style="flex:0 0 45%"' : ""}><b>${escapeHtml(label)}</b><p>(Ký, ghi rõ họ tên)</p><div class="signature-space"></div></div>`).join("")}</div>`;
function header(code: string) {
  return `<header><div><b>CÔNG TY CỔ PHẦN CÔNG NGHỆ<br>VCS VIỆT NAM</b><p>${escapeHtml(code)}</p></div><div><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><b>Độc lập - Tự do - Hạnh phúc</b><p>Hà Nội, ngày ${new Date().toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p></div></header>`;
}
function document(
  title: string,
  code: string,
  content: string,
  orientation: PrintDocument["orientation"],
): PrintDocument {
  return {
    title,
    orientation,
    html: `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
    @page { size: A4 ${orientation}; margin: 10mm; }
    * { box-sizing: border-box; } body { margin: 0; color: #000; background: #fff; font-family: "Times New Roman", serif; font-size: ${orientation === "landscape" ? "10" : "12"}pt; line-height: 1.35; }
    main { margin: 0 auto; padding: 10mm; max-width: ${orientation === "landscape" ? "297" : "210"}mm; }
    header { display: flex; justify-content: space-between; gap: 12mm; text-align: center; font-size: 10pt; } header > div { flex: 1; }
    h1 { font-size: 15pt; text-align: center; margin: 6mm 0 3mm; } h2 { font-size: 12pt; margin: 5mm 0 2mm; } h3 { font-size: 10pt; margin: 3mm 0 1mm; }
    p { margin: 2mm 0; white-space: pre-wrap; overflow-wrap: anywhere; } .center { text-align: center; } .muted { font-size: 9pt; } .status { text-align: right; font-size: 9pt; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; margin: 2mm 0; } th,td { border: 1px solid #333; padding: 1.5mm; vertical-align: top; overflow-wrap: anywhere; white-space: pre-wrap; } th { background: #f1f1f1; font-weight: bold; } .details .label { width: 30%; text-align: left; background: #fff; }
    .funnel { font-size: 8pt; } .funnel th,.funnel td { text-align: center; padding: 1mm; } .funnel th:first-child,.funnel td:first-child { text-align: left; } .funnel .source { width: 11%; } .total { font-weight: bold; background: #f3f3f3; }
    thead { display: table-header-group; } tr { break-inside: avoid; } .signatures { display: flex; justify-content: space-around; gap: 5mm; text-align: center; margin-top: 7mm; break-inside: avoid; } .signatures > div { flex: 1; } .signature-space { height: 15mm; } .week { break-inside: avoid; } .page-break { break-before: page; }
    @media print { main { padding: 0; max-width: none; } body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
  </style></head><body><main>${header(code)}<h1>${escapeHtml(title)}</h1>${content}</main></body></html>`,
  };
}
export function planPrintDocument(
  record: RecordItem,
  records: RecordItem[] = [],
): PrintDocument {
  const data = record.data;
  const proposal = (records || []).find(
    (r) => r.module === "proposals" && r.id === data.proposalId,
  );
  const content = `<p class="center">Lập trên cơ sở đề xuất tuyển dụng đã được chấp nhận</p><p class="status">${value(record.code)} · Trạng thái: ${value(record.status)}</p>
    <h2>1. THÔNG TIN KẾ HOẠCH</h2>${table([
      row("Tên kế hoạch", value(data.name)),
      row("Mã đề xuất", value(data.proposalCode || proposal?.code)),
      row("Tên đề xuất", value(data.proposalName || proposal?.data.name)),
      row("Phòng ban", value(data.department)),
      row("Người chịu trách nhiệm", value(data.ownerName || data.owner)),
      row("Thời gian thực hiện", value(data.executionPeriod)),
      row(
        "Mức lương dự kiến",
        `Từ ${amount(data.salaryMin ?? data.salary)} đến ${amount(data.salaryMax ?? data.salary)}`,
      ),
      row("Thời gian tuyển dụng", `Từ ${d(data.startDate)} đến ${d(data.endDate)}`),
      row(
        "Thời gian nhận hồ sơ",
        `Từ ${d(data.applicationStart)} đến ${d(data.applicationEnd)}`,
      ),
      row("Phương thức tuyển dụng", value(data.method)),
    ])}<h2>2. THÔNG TIN TUYỂN DỤNG</h2>${table([
      row("Lý do đề xuất", value(data.reason)),
      row("Thông tin vị trí cần tuyển", value(data.position)),
      row("Phòng ban/bộ phận cần tuyển", value(data.department)),
      row("Vị trí cần tuyển", value(data.position)),
      row("Vị trí tuyển dụng khác", value(data.otherPosition)),
      row("Số lượng tuyển", value(data.quantity)),
      row("Thời gian dự kiến cần nhân sự", d(data.neededDate)),
    ])}<h2>3. TIÊU CHUẨN TUYỂN DỤNG</h2>${table(
      [
        ["age", "Độ tuổi"],
        ["gender", "Giới tính"],
        ["education", "Trình độ"],
        ["specialty", "Chuyên môn"],
        ["experience", "Kinh nghiệm"],
        ["english", "Anh ngữ"],
        ["computer", "Tin học"],
        ["softSkills", "Kỹ năng mềm"],
        ["certifications", "Chứng chỉ"],
        ["otherRequirements", "Yêu cầu khác"],
      ].map(([key, label]) => row(label, value(data[key]))),
    )}<h2>4. MÔ TẢ CÔNG VIỆC VÀ ĐIỀU KIỆN LÀM VIỆC</h2>${table([
      row("Mô tả công việc", value(data.description)),
      row("Giờ làm việc", value(data.workingHours)),
      row("Làm việc tại", escapeHtml(location)),
    ])}<p>Ghi chú kế hoạch: ${value(data.planNotes)}</p>${signatures(["CÁN BỘ LÃNH ĐẠO ĐỀ NGHỊ", "CÁN BỘ HÀNH CHÍNH", "GIÁM ĐỐC PHÊ DUYỆT"])}`;
  return document("KẾ HOẠCH TUYỂN DỤNG NHÂN SỰ", "BM-TDNS-02", content, "portrait");
}
export function offerPrintDocument(record: RecordItem): PrintDocument {
  const data = record.data;
  const ratio =
    Number(data.salary) > 0 && data.probationSalary != null
      ? `${Math.round((Number(data.probationSalary) / Number(data.salary)) * 10000) / 100}%`
      : "…………%";
  const content = `<p class="status">${value(record.code)} · Trạng thái: ${value(record.status)}</p>
    ${record.status !== "Được chấp nhận" ? '<p class="center"><b>BẢN DỰ THẢO – CHƯA ĐƯỢC PHÊ DUYỆT</b></p>' : ""}
    <p><b>Kính gửi: ${value(data.name)}</b></p><p>Cảm ơn bạn đã tham gia quy trình tuyển dụng tại VCS Việt Nam. Chúng tôi gửi đến bạn đề nghị nhận việc tại vị trí ${value(data.position)} với các nội dung sau:</p>
    ${table([
      row(
        "1. Vị trí công việc",
        `${value(data.position)} · Phòng ban: ${value(data.department)}`,
      ),
      row("2. Địa điểm làm việc", escapeHtml(location)),
      row("3. Ngày bắt đầu làm việc", `${d(data.startDate)} · 08:30`),
      row("4. Thời gian thử việc", `${value(data.probationMonths)} tháng`),
      row(
        "5. Loại hợp đồng",
        ["Toàn thời gian cố định", "Hợp đồng dự án", "Khác"]
          .map((label) => `${data.contract === label ? "☑" : "☐"} ${label}`)
          .join("     "),
      ),
      row(
        "6. Giai đoạn thử việc",
        `${value(data.probationMonths)} tháng · Từ ${d(data.probationStart)} đến ${d(data.probationEnd)}`,
      ),
      row(
        "7. Lương thử việc (Gross)",
        `${amount(data.probationSalary)}/tháng · Bằng ${ratio} lương chính thức`,
      ),
      row("8. Lương chính thức (Gross)", `${amount(data.salary)}/tháng`),
      row(
        "9. Phụ cấp & trợ cấp",
        `Ăn trưa/đi lại: ${amount(data.mealAllowance)}/tháng\nĐiện thoại/thiết bị: ${amount(data.phoneAllowance)}/tháng`,
      ),
      row("10. Chế độ thưởng/KPI", value(data.bonus)),
      row("Chế độ BHXH", "Theo quy định của Luật BHXH"),
      row("Thời gian làm việc", "Thứ 2–Thứ 6: 08:00–17:30\nThứ 7: 08:00–12:00"),
      row("Người quản lý trực tiếp", value(data.managerName || data.manager)),
    ])}<h2>Chuẩn bị cho ngày nhận việc</h2><p>Vui lòng chuẩn bị bản sao CCCD, sơ yếu lý lịch, bằng cấp và các hồ sơ theo hướng dẫn của Nhân sự. Bộ phận Nhân sự đón tiếp bạn tại sảnh công ty lúc 08:30 ngày ${d(data.startDate)} để làm thủ tục hội nhập.</p>
    <p>Liên hệ: Lê Thị Mỹ Hương – Phụ trách tuyển dụng\nSố điện thoại: 088 269 2705</p><p>Chúng tôi mong được chào đón bạn tại VCS Việt Nam.\nTrân trọng!</p>${signatures(["Giám đốc"], true)}`;
  return document("THƯ MỜI NHẬN VIỆC", "BM-TDNS-03", content, "portrait");
}
function funnelTable(
  rows: Array<{ source: string; counts: number[] }>,
  totals: number[],
) {
  return `<table class="funnel"><thead><tr><th class="source">Nguồn</th>${recruitmentColumns.map((label) => `<th>${escapeHtml(label)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr><td>${escapeHtml(r.source)}</td>${r.counts.map((n) => `<td>${n}</td>`).join("")}</tr>`).join("")}<tr class="total"><td>Tổng số</td>${totals.map((n) => `<td>${n}</td>`).join("")}</tr></tbody></table>`;
}
export function recruitmentPrintDocument(
  results: PlanResult[],
  from: string,
  to: string,
  mode: "plan" | "position",
  author: string,
  unit = "",
): PrintDocument {
  const title =
    mode === "plan"
      ? "BÁO CÁO KẾT QUẢ TUYỂN DỤNG THEO KẾ HOẠCH"
      : "BÁO CÁO KẾT QUẢ TUYỂN DỤNG THEO VỊ TRÍ";
  let content = `<p>Kỳ báo cáo: Từ ${d(from)} đến ${d(to)} · Người lập: ${value(author)}</p><p class="muted">${escapeHtml(reportCountingNote)}</p>`;
  if (mode === "position") content += `<p>Đơn vị lập báo cáo: ${value(unit)}</p>`;
  if (mode === "plan")
    content += results
      .map(({ plan, weeks, counts }) => {
        const data = plan.data;
        const target = Number(data.quantity || 0);
        return `${table([row("Mã kế hoạch", value(plan.code)), row("Tên kế hoạch", value(data.name)), row("Đơn vị/phòng ban", value(data.department)), row("Người phụ trách", value(data.ownerName || data.owner)), row("Vị trí tuyển dụng", value(data.position)), row("Ngày lập báo cáo", d(new Date().toISOString()))])}
      ${weeks.map((week, i) => `<section class="week"><h3>Tuần ${i + 1} · ${d(week.from)} – ${d(week.to)}</h3>${funnelTable(week.sources, week.counts)}</section>`).join("")}
      <h2>TỔNG HỢP KẾT QUẢ KỲ BÁO CÁO</h2><table><thead><tr><th>Chỉ tiêu</th><th>Kế hoạch</th><th>Thực tế</th><th>Tỷ lệ hoàn thành</th><th>Ghi chú/Nguyên nhân</th></tr></thead><tbody>
      ${[
        ["Số lượng cần tuyển", target, counts[8]],
        ["Số hồ sơ đạt yêu cầu", null, counts[1]],
        ["Số ứng viên nhận Offer", null, counts[6]],
        ["Số ứng viên nhận việc chính thức", target, counts[8]],
      ]
        .map(
          ([label, planned, actual]) =>
            `<tr><td>${escapeHtml(label)}</td><td>${planned ?? "—"}</td><td>${actual}</td><td>${Number(planned) > 0 ? `${Math.round((Number(actual) / Number(planned)) * 10000) / 100}%` : "—"}</td><td></td></tr>`,
        )
        .join("")}
      <tr><td>Thời gian tuyển dụng</td><td>${d(data.startDate)} – ${d(data.endDate)}</td><td>—</td><td>—</td><td>Chưa có mốc đóng tuyển thực tế</td></tr></tbody></table>`;
      })
      .join("");
  else {
    content += `<table class="funnel position-report"><thead><tr>${["Vị trí tuyển", "Phòng ban", "Chỉ tiêu", "Kế hoạch tuyển dụng", "Ngày bắt đầu", "Ngày kết thúc", "Nguồn", ...recruitmentColumns].map((label) => `<th>${escapeHtml(label)}</th>`).join("")}</tr></thead><tbody>`;
    content += results
      .map(
        ({ plan, sources, counts }) =>
          sources
            .map(
              (source, i) =>
                `<tr>${i === 0 ? `<td rowspan="${sources.length + 1}">${value(plan.data.position)}</td><td rowspan="${sources.length + 1}">${value(plan.data.department)}</td><td rowspan="${sources.length + 1}">${value(plan.data.quantity)}</td><td rowspan="${sources.length + 1}">${value(plan.code)}<br>${value(plan.data.name)}</td><td rowspan="${sources.length + 1}">${d(plan.data.startDate)}</td><td rowspan="${sources.length + 1}">${d(plan.data.endDate)}</td>` : ""}<td>${escapeHtml(source.source)}</td>${source.counts.map((n) => `<td>${n}</td>`).join("")}</tr>`,
            )
            .join("") +
          `<tr class="total"><td>Tổng kế hoạch</td>${counts.map((n) => `<td>${n}</td>`).join("")}</tr>`,
      )
      .join("");
    content += `<tr class="total"><td colspan="6">Tổng cộng ${results.length} kế hoạch · Chỉ tiêu: ${results.reduce((n, r) => n + Number(r.plan.data.quantity || 0), 0)}</td><td>Tổng số</td>${addCounts(
      results.map((r) => r.counts),
    )
      .map((n) => `<td>${n}</td>`)
      .join("")}</tr></tbody></table>`;
  }
  content += `<p class="muted">${escapeHtml(reportInterviewNote)}</p>${signatures()}`;
  return document(
    title,
    mode === "plan" ? "BC-TDNS-01" : "BC-TDNS-02",
    content,
    "landscape",
  );
}
