import { useEffect, useState, useRef } from "react";
import { ChevronDown, Building2, Layers, Check } from "lucide-react";
import { type RecordItem } from "../../../shared/domain";

export function DepartmentSelect({
  value,
  onChange,
  departments,
  jobs,
}: {
  value: string;
  onChange: (val: string) => void;
  departments: string[];
  jobs: RecordItem[];
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const deptCounts: Record<string, number> = {};
  departments.forEach((d) => {
    deptCounts[d] = jobs.filter((j) => j.data?.department === d).length;
  });
  const totalCount = jobs.length;
  const currentLabel = value === "all" ? "Tất cả phòng ban" : value;

  return (
    <div className="dept-select-wrap" ref={containerRef}>
      <>
        <select
          aria-label="Phòng ban tuyển dụng"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="visually-hidden-select"
          tabIndex={-1}
        >
          <option value="all">Tất cả phòng ban</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </>

      <button
        type="button"
        className={`dept-select-trigger ${open ? "active" : ""}`}
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <div className="dept-select-main">
          <Building2 size={16} className="dept-select-icon" />
          <span className="dept-select-text">{currentLabel}</span>
          {value !== "all" && (
            <span className="dept-select-count">{deptCounts[value] || 0} vị trí</span>
          )}
        </div>
        <ChevronDown size={15} className={`dept-select-arrow ${open ? "rotated" : ""}`} />
      </button>

      {open && (
        <div className="dept-select-dropdown" role="listbox">
          <div className="dept-dropdown-head">
            <span>Phòng ban tuyển dụng</span>
            <small>{totalCount} vị trí đang mở</small>
          </div>
          <div className="dept-dropdown-list">
            <button
              type="button"
              className={`dept-option-item ${value === "all" ? "selected" : ""}`}
              role="option"
              aria-selected={value === "all"}
              onClick={() => {
                onChange("all");
                setOpen(false);
              }}
            >
              <div className="dept-option-left">
                <div className="dept-option-icon">
                  <Layers size={14} />
                </div>
                <div className="dept-option-labels">
                  <span className="dept-option-title">Tất cả phòng ban</span>
                  <span className="dept-option-desc">
                    Toàn bộ cơ hội việc làm tại VCS
                  </span>
                </div>
              </div>
              <div className="dept-option-right">
                <span className="dept-option-badge">{totalCount} việc làm</span>
                {value === "all" && <Check size={15} className="dept-option-check" />}
              </div>
            </button>

            <div className="dept-dropdown-divider" />

            {departments.map((d) => {
              const count = deptCounts[d] || 0;
              const isSelected = value === d;
              return (
                <button
                  key={d}
                  type="button"
                  className={`dept-option-item ${isSelected ? "selected" : ""}`}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(d);
                    setOpen(false);
                  }}
                >
                  <div className="dept-option-left">
                    <div className="dept-option-icon">
                      <Building2 size={14} />
                    </div>
                    <div className="dept-option-labels">
                      <span className="dept-option-title">{d}</span>
                    </div>
                  </div>
                  <div className="dept-option-right">
                    <span className="dept-option-badge">{count} việc làm</span>
                    {isSelected && <Check size={15} className="dept-option-check" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
