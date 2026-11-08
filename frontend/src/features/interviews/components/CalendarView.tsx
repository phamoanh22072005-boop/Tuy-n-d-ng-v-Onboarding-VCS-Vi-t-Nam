import { useState } from "react";
import { ChevronRight, ChevronLeft } from "lucide-react";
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
  const first = new Date(month);
  const offset = (first.getDay() + 6) % 7;
  const cells = Array.from(
    { length: 42 },
    (_, i) => new Date(month.getFullYear(), month.getMonth(), i - offset + 1),
  );
  return (
    <div className="calendar">
      <div className="calendar-head">
        <h2>
          Tháng {month.getMonth() + 1}, {month.getFullYear()}
        </h2>
        <div>
          <button
            className="btn"
            onClick={() =>
              setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
            }
          >
            Hôm nay
          </button>
          <button
            className="icon-btn"
            aria-label="Tháng trước"
            onClick={() =>
              setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))
            }
          >
            <ChevronLeft size={18} />
          </button>
          <button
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
      <div className="calendar-grid">
        {["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"].map((d) => (
          <div key={d} className="calendar-day-label">
            {d}
          </div>
        ))}
        {cells.map((d) => (
          <div
            key={d.toISOString()}
            className={`calendar-cell ${d.getMonth() !== month.getMonth() ? "outside" : ""} ${d.toDateString() === new Date().toDateString() ? "today" : ""}`}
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
  );
}
