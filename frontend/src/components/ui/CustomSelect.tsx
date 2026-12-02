import type { UseFormRegisterReturn } from "react-hook-form";
import { useEffect, useLayoutEffect, useState, useRef, useId } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, Search, type LucideIcon } from "lucide-react";
import { normalizeSearch } from "../../lib/search";

export interface CustomSelectOption {
  value: string;
  label: string;
  badge?: string | number;
  desc?: string;
  icon?: LucideIcon;
  dotColor?: "green" | "red" | "amber" | "blue" | "gray";
}

function getOptionStatusDot(
  label: string,
): "green" | "red" | "amber" | "blue" | "gray" | null {
  const trimmed = label.trim();

  if (
    [
      "Nhân viên chính thức",
      "Đã ghi nhận nhận bàn giao",
      "Đã xác nhận",
      "Đồng ý nhận việc",
      "Được chấp nhận",
      "Đã hoàn thành",
      "Đang sử dụng",
      "Đang áp dụng",
      "Kết thúc hội nhập",
      "Hoạt động",
      "Đã đủ hồ sơ",
      "Đạt yêu cầu phỏng vấn",
      "Phù hợp",
      "Có bằng chứng đáp ứng JD",
      "Xác nhận tham gia",
      "high",
      "Phù hợp cao (≥80%)",
    ].includes(trimmed)
  )
    return "green";

  if (
    [
      "Chấm dứt sau thử việc",
      "Từ chối nhận việc",
      "Hết hạn phản hồi",
      "Không phù hợp",
      "Không phù hợp - Vòng CV",
      "Không phù hợp - Vòng PV",
      "Kết thúc tuyển dụng",
      "Chấm dứt hợp đồng",
      "Từ chối",
      "Đã hủy",
      "Khóa",
      "Đã khóa",
      "Chấm dứt hội nhập",
      "Chưa đạt",
      "Từ chối phỏng vấn",
      "Không tham gia",
      "Không đạt yêu cầu phỏng vấn",
      "Đề xuất loại — chờ HR",
      "Đề xuất loại — chờ HR xác minh",
      "low",
      "Cần cân nhắc (<60%)",
    ].includes(trimmed)
  )
    return "red";

  if (
    [
      "Chờ sàng lọc",
      "Cân nhắc",
      "Chờ đánh giá thử việc",
      "Chờ HR quyết định",
      "Chờ hiệu lực quyết định",
      "Chờ bàn giao",
      "Đã bàn giao – Chờ xác nhận nhận",
      "Chờ kiểm tra",
      "Chờ kiểm tra hồ sơ",
      "Yêu cầu bổ sung",
      "Chờ phản hồi",
      "Chờ phê duyệt",
      "Yêu cầu chỉnh sửa",
      "Chờ lên lịch phỏng vấn",
      "Chưa đủ hồ sơ",
      "Cần HR xác minh thêm",
      "Cần kiểm tra thêm",
      "Tạm dừng",
      "Chưa gửi thư mời",
      "Chờ đánh giá",
      "Đang đánh giá",
      "medium",
      "Khá (60% - 79%)",
    ].includes(trimmed)
  )
    return "amber";

  if (
    [
      "Lên lịch phỏng vấn",
      "Đã lên lịch phỏng vấn",
      "Lên lịch phỏng vấn bổ sung",
      "Đang được đề xuất offer",
      "Chuẩn bị hội nhập",
      "Đang hội nhập",
      "Đang đăng tuyển",
      "Đã gửi thư mời",
      "Tiếp tục hội nhập",
      "Đang tự động xử lý CV",
      "Đang xử lý",
    ].includes(trimmed)
  )
    return "blue";

  if (
    [
      "Bản nháp",
      "Đã đóng",
      "Ngừng sử dụng",
      "Lưu trữ",
      "Hết hiệu lực",
      "Chưa sàng lọc",
      "Tất cả",
      "Tất cả trạng thái",
      "Tất cả kết quả",
      "all",
    ].includes(trimmed)
  )
    return "gray";

  return null;
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder,
  ariaLabel,
  className = "",
  icon: DefaultIcon,
  disabled = false,
  registered,
}: {
  value?: string;
  onChange?: (val: string) => void;
  options: (string | CustomSelectOption)[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  icon?: LucideIcon;
  disabled?: boolean;
  registered?: UseFormRegisterReturn;
}) {
  const listboxId = useId();
  const [open, setOpen] = useState(false);
  const [internalVal, setInternalVal] = useState(value ?? "");
  const [query, setQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const ref = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [popup, setPopup] = useState<{
    container: HTMLElement;
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const selectRef = useRef<HTMLSelectElement | null>(null);

  useEffect(() => {
    if (value !== undefined) {
      setInternalVal(value);
    }
  }, [value]);

  useEffect(() => {
    if (!open) {
      setQuery("");
    } else {
      const timer = setTimeout(() => {
        if (options.length > 7) searchInputRef.current?.focus({ preventScroll: true });
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [open, options.length]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        ref.current &&
        !ref.current.contains(e.target as Node) &&
        !dropdownRef.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const handleFocus = (e: FocusEvent) => {
      if (!ref.current?.contains(e.target as Node) && !dropdownRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("focusin", handleFocus);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("focusin", handleFocus);
    };
  }, []);

  useLayoutEffect(() => {
    if (!open || !ref.current) return;
    const modal = ref.current.closest<HTMLElement>(".modal");
    const container = modal || document.body;
    const reposition = () => {
      if (!ref.current) return;
      const trigger = (triggerRef.current || ref.current).getBoundingClientRect();
      const bounds = modal?.getBoundingClientRect();
      const viewport = window.visualViewport;
      const viewportTop = viewport?.offsetTop || 0;
      const viewportLeft = viewport?.offsetLeft || 0;
      const viewportBottom = viewportTop + (viewport?.height || window.innerHeight);
      const viewportRight = viewportLeft + (viewport?.width || window.innerWidth);
      const minTop = Math.max(bounds?.top ?? viewportTop, viewportTop) + 8;
      const maxBottom = Math.min(bounds?.bottom ?? viewportBottom, viewportBottom) - 8;
      const minLeft = Math.max(bounds?.left ?? viewportLeft, viewportLeft) + 8;
      const maxRight = Math.min(bounds?.right ?? viewportRight, viewportRight) - 8;
      if (trigger.bottom < minTop || trigger.top > maxBottom) {
        setOpen(false);
        return;
      }
      const width = Math.min(Math.max(trigger.width, 240), 400, maxRight - minLeft);
      const below = Math.max(0, maxBottom - trigger.bottom - 5);
      const above = Math.max(0, trigger.top - minTop - 5);
      const upward = below < 300 && above > below;
      const maxHeight = Math.min(320, upward ? above : below);
      const height = Math.min(dropdownRef.current?.offsetHeight ?? 300, maxHeight);
      const top = upward ? trigger.top - height - 5 : trigger.bottom + 5;
      const next = {
        container,
        top: top - (bounds?.top ?? 0),
        left:
          Math.max(minLeft, Math.min(trigger.left, maxRight - width)) -
          (bounds?.left ?? 0),
        width,
        maxHeight,
      };
      setPopup(current => current && current.container === next.container &&
        current.top === next.top && current.left === next.left && current.width === next.width && current.maxHeight === next.maxHeight
        ? current : next);
    };
    reposition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    window.visualViewport?.addEventListener("resize", reposition);
    window.visualViewport?.addEventListener("scroll", reposition);
    const observer = new ResizeObserver(reposition);
    observer.observe(ref.current);
    if (dropdownRef.current) observer.observe(dropdownRef.current);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
      window.visualViewport?.removeEventListener("resize", reposition);
      window.visualViewport?.removeEventListener("scroll", reposition);
      observer.disconnect();
    };
  }, [open, popup?.container]);

  const normalizedOptions: CustomSelectOption[] = options.map((o) =>
    typeof o === "string" ? { value: o, label: o } : o,
  );

  const isStatusSelect = Boolean(
    ariaLabel?.toLowerCase().includes("trạng thái") ||
    ariaLabel?.toLowerCase().includes("status") ||
    placeholder?.toLowerCase().includes("trạng thái") ||
    className?.includes("status") ||
    normalizedOptions.some((opt) => getOptionStatusDot(opt.label) !== null),
  );

  const getDotForOption = (opt: CustomSelectOption) => {
    if (opt.dotColor) return opt.dotColor;
    const dot = getOptionStatusDot(opt.label);
    if (dot) return dot;
    if (isStatusSelect) return "gray";
    return null;
  };

  const currentValue = value !== undefined ? value : internalVal;
  const selectedOption = normalizedOptions.find(
    (o) => String(o.value) === String(currentValue),
  );
  const displayLabel = selectedOption ? selectedOption.label : placeholder || "Chọn...";
  const ActiveIcon = selectedOption?.icon || DefaultIcon;
  const activeDot = selectedOption
    ? getDotForOption(selectedOption)
    : isStatusSelect
      ? "gray"
      : null;

  const handleSelectOption = (optVal: string) => {
    setInternalVal(optVal);
    if (selectRef.current) {
      selectRef.current.value = optVal;
    }
    registered?.onChange?.({
      target: { value: optVal, name: registered?.name },
    });
    onChange?.(optVal);
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  const filteredOptions = query.trim()
    ? normalizedOptions.filter((opt) =>
        normalizeSearch(query).split(" ").every(token => normalizeSearch([opt.label, opt.desc].join(" ")).includes(token)),
      )
    : normalizedOptions;

  return (
    <div
      className={`custom-select-wrap ${className} ${disabled ? "disabled" : ""} ${open ? "is-open" : ""}`}
      ref={ref}
    >
      <select
        {...registered}
        ref={(el) => {
          selectRef.current = el;
          if (registered?.ref) {
            if (typeof registered.ref === "function") {
              registered.ref(el);
            }
          }
        }}
        aria-label={ariaLabel}
        value={currentValue}
        onChange={(e) => {
          setInternalVal(e.target.value);
          registered?.onChange?.(e);
          onChange?.(e.target.value);
        }}
        disabled={disabled}
        className="visually-hidden-select"
        tabIndex={-1}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {normalizedOptions.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        className={`custom-select-trigger ${open ? "active" : ""}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!disabled) setOpen(!open);
        }}
        aria-label={ariaLabel}
        aria-controls={open ? listboxId : undefined}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            return;
          }
          if (open && ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
            event.preventDefault();
            const options = dropdownRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]');
            const index = event.key === "End" || event.key === "ArrowUp" ? (options?.length || 1) - 1 : 0;
            options?.[index]?.focus();
            return;
          }
          if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
            event.preventDefault();
            const current = normalizedOptions.findIndex(
              (option) => option.value === currentValue,
            );
            const next =
              event.key === "Home"
                ? 0
                : event.key === "End"
                  ? normalizedOptions.length - 1
                  : Math.max(
                      0,
                      Math.min(
                        normalizedOptions.length - 1,
                        current + (event.key === "ArrowDown" ? 1 : -1),
                      ),
                    );
            if (normalizedOptions[next])
              handleSelectOption(normalizedOptions[next].value);
          }
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <div className="custom-select-main">
          {activeDot && (
            <span className={`custom-option-dot ${activeDot}`} aria-hidden="true" />
          )}
          {ActiveIcon && <ActiveIcon size={14} className="custom-select-icon" />}
          <span
            className={`custom-select-text ${!selectedOption && placeholder ? "placeholder" : ""}`}
          >
            {displayLabel}
          </span>
          {selectedOption?.badge && (
            <span className="custom-select-badge">{selectedOption.badge}</span>
          )}
        </div>
        <ChevronDown
          size={14}
          className={`custom-select-arrow ${open ? "rotated" : ""}`}
        />
      </button>

      {open &&
        popup &&
        createPortal(
          <div
            className="custom-select-dropdown custom-select-dropdown-portal"
            ref={dropdownRef}
            style={{
              position: popup.container === document.body ? "fixed" : "absolute",
              top: popup.top,
              left: popup.left,
              width: popup.width,
              maxHeight: popup.maxHeight,
            }}
            role="listbox"
            id={listboxId}
            aria-label={ariaLabel || placeholder}
            onKeyDown={event => {
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                setOpen(false);
                triggerRef.current?.focus({ preventScroll: true });
                return;
              }
              if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
              if (event.target === searchInputRef.current && event.key !== "ArrowDown") return;
              event.preventDefault();
              event.stopPropagation();
              const options = Array.from(dropdownRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') || []);
              const current = options.indexOf(document.activeElement as HTMLButtonElement);
              const index = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1
                : Math.max(0, Math.min(options.length - 1, current + (event.key === "ArrowDown" ? 1 : -1)));
              options[index]?.focus();
            }}
          >
            {ariaLabel && (
              <div className="custom-dropdown-head">
                <span>{ariaLabel}</span>
                <small>{normalizedOptions.length} lựa chọn</small>
              </div>
            )}

            {/* Quick Search inside dropdown if > 7 options */}
            {normalizedOptions.length > 7 && (
              <div className="custom-dropdown-search-box">
                <Search size={13} className="search-icon" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Tìm kiếm lựa chọn..."
                  aria-label={`Tìm trong ${ariaLabel || placeholder || "lựa chọn"}`}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={e => {
                    if (!["Escape", "ArrowDown"].includes(e.key)) e.stopPropagation();
                  }}
                  className="dropdown-search-input"
                />
              </div>
            )}

            <div className="custom-dropdown-list">
              {placeholder && !query && (
                <button
                  type="button"
                  className={`custom-option-item ${!currentValue ? "selected" : ""}`}
                  role="option"
                  aria-selected={!currentValue}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleSelectOption("");
                  }}
                >
                  <div className="custom-option-left">
                    <span className="custom-option-title muted">{placeholder}</span>
                  </div>
                  {!currentValue && <Check size={14} className="custom-option-check" />}
                </button>
              )}

              {filteredOptions.length === 0 ? (
                <div className="custom-dropdown-empty">
                  <span>Không tìm thấy lựa chọn nào</span>
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = String(currentValue) === String(opt.value);
                  const OptIcon = opt.icon;
                  const dot = getDotForOption(opt);

                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className={`custom-option-item ${isSelected ? "selected" : ""}`}
                      role="option"
                      aria-selected={isSelected}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleSelectOption(opt.value);
                      }}
                    >
                      <div className="custom-option-left">
                        {dot && (
                          <span
                            className={`custom-option-dot ${dot}`}
                            aria-hidden="true"
                          />
                        )}
                        {OptIcon && (
                          <div className="custom-option-icon">
                            <OptIcon size={14} />
                          </div>
                        )}
                        <div className="custom-option-labels">
                          <span className="custom-option-title">{opt.label}</span>
                          {opt.desc && (
                            <span className="custom-option-desc">{opt.desc}</span>
                          )}
                        </div>
                      </div>
                      <div className="custom-option-right">
                        {opt.badge && (
                          <span className="custom-option-badge">{opt.badge}</span>
                        )}
                        {isSelected && (
                          <Check size={14} className="custom-option-check" />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          popup.container,
        )}
    </div>
  );
}
