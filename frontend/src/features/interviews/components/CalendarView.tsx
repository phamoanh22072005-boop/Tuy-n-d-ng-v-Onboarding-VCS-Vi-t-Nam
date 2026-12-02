import { useEffect, useRef, useState } from "react";
import { ChevronRight, ChevronLeft, CalendarDays } from "lucide-react";
import { type RecordItem } from "../../../shared/domain";

export function CalendarView({
  rows,
  onClick,
}: {
  rows: RecordItem[];
  onClick: (r: RecordItem) => void;
}) {
  const [month, setMonth] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const today = new Date();
  const todayCell = useRef<HTMLDivElement>(null);
  const [todayRequest, setTodayRequest] = useState(0);
  useEffect(() => {
    if (!todayRequest) return;
    todayCell.current?.focus({ preventScroll: true });
    todayCell.current?.scrollIntoView({
      block: "center",
      inline: "nearest",
      behavior: "smooth",
    });
  }, [todayRequest]);
  const currentYear = today.getFullYear();
  const firstYear = Math.min(currentYear - 3, month.getFullYear());
  const lastYear = Math.max(currentYear + 3, month.getFullYear());
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i);
  const months = [
    "Tháng 1",
    "Tháng 2",
    "Tháng 3",
    "Tháng 4",
    "Tháng 5",
    "Tháng 6",
    "Tháng 7",
    "Tháng 8",
    "Tháng 9",
    "Tháng 10",
    "Tháng 11",
    "Tháng 12",
  ];

  const first = new Date(month);
  const offset = (first.getDay() + 6) % 7;
  const cells = Array.from(
    { length: 42 },
    (_, i) => new Date(month.getFullYear(), month.getMonth(), i - offset + 1),
  );

  return (
    <div className="calendar">
      <div className="calendar-head">
        <div className="calendar-title-wrap">
          <span className="calendar-title-icon">
            <CalendarDays size={18} />
          </span>
          <div className="calendar-select-group">
            <select
              aria-label="Chọn tháng"
              className="calendar-month-select"
              value={month.getMonth()}
              onChange={(e) =>
                setMonth(new Date(month.getFullYear(), Number(e.target.value), 1))
              }
            >
              {months.map((name, idx) => (
                <option key={idx} value={idx}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label="Chọn năm"
              className="calendar-year-select"
              value={month.getFullYear()}
              onChange={(e) =>
                setMonth(new Date(Number(e.target.value), month.getMonth(), 1))
              }
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  Năm {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="calendar-nav-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              const now = new Date();
              setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
              setTodayRequest((request) => request + 1);
            }}
          >
            Hôm nay
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Tháng trước"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
            }
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Tháng sau"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))
            }
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="calendar-grid-scroll">
        <div className="calendar-grid">
          {["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"].map((d) => (
            <div key={d} className="calendar-day-label">
              {d}
            </div>
          ))}
          {cells.map((d) => (
            <div
              key={d.toISOString()}
              ref={d.toDateString() === today.toDateString() ? todayCell : undefined}
              tabIndex={d.toDateString() === today.toDateString() ? -1 : undefined}
              aria-current={
                d.toDateString() === today.toDateString() ? "date" : undefined
              }
              aria-label={d.toLocaleDateString("vi-VN")}
              className={`calendar-cell ${d.getMonth() !== month.getMonth() ? "outside" : ""} ${d.toDateString() === today.toDateString() ? "today" : ""}`}
            >
              <span>{d.getDate()}</span>
              {rows
                .filter(
                  (r) => new Date(r.data.scheduledAt).toDateString() === d.toDateString(),
                )
                .map((r) => (
                  <button key={r.id} onClick={() => onClick(r)}>
                    {new Date(r.data.scheduledAt).toLocaleTimeString("vi-VN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    · {r.data.name}
                    <small>{r.data.position}</small>
                  </button>
                ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
