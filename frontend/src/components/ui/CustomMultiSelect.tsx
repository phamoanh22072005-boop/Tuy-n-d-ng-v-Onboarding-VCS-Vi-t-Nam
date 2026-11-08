import { useEffect, useLayoutEffect, useState, useRef, useId } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, Search, X } from "lucide-react";

export interface CustomMultiSelectOption {
  value: string;
  label: string;
  code?: string;
  desc?: string;
  disabled?: boolean;
}

export function CustomMultiSelect({
  values = [],
  onChange,
  options,
  placeholder = "Chọn các vị trí...",
  ariaLabel,
  className = "",
  disabled = false,
  maxTagsDisplay = 3,
}: {
  values?: string[];
  onChange?: (vals: string[]) => void;
  options: (string | CustomMultiSelectOption)[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  disabled?: boolean;
  maxTagsDisplay?: number;
}) {
  const listboxId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const ref = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [popup, setPopup] = useState<{
    container: HTMLElement;
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  const normalizedOptions: CustomMultiSelectOption[] = options.map((o) =>
    typeof o === "string" ? { value: o, label: o } : o,
  );

  // Close on outside click or Escape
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
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Autofocus search on open
  useEffect(() => {
    if (!open) {
      setQuery("");
    } else {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, [open]);

  // Positioning
  useLayoutEffect(() => {
    if (!open || !ref.current) return;
    const modal = ref.current.closest<HTMLElement>(".modal");
    const container = modal || document.body;
    const reposition = () => {
      if (!ref.current) return;
      const trigger = ref.current.getBoundingClientRect();
      const bounds = modal?.getBoundingClientRect();
      const minTop = (bounds?.top ?? 0) + 8;
      const maxBottom = (bounds?.bottom ?? window.innerHeight) - 8;
      const minLeft = (bounds?.left ?? 0) + 8;
      const maxRight = (bounds?.right ?? window.innerWidth) - 8;
      const width = Math.min(Math.max(trigger.width, 280), 460, maxRight - minLeft);
      const below = Math.max(0, maxBottom - trigger.bottom - 5);
      const above = Math.max(0, trigger.top - minTop - 5);
      const upward = below < 260 && above > below;
      const maxHeight = Math.min(320, upward ? above : below);
      const height = Math.min(dropdownRef.current?.offsetHeight ?? 280, maxHeight);
      const top = upward ? trigger.top - height - 5 : trigger.bottom + 5;
      setPopup({
        container,
        top: top - (bounds?.top ?? 0),
        left:
          Math.max(minLeft, Math.min(trigger.left, maxRight - width)) -
          (bounds?.left ?? 0),
        width,
        maxHeight,
      });
    };
    reposition();
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open, popup?.container]);

  const selectedOptions = normalizedOptions.filter((opt) => values.includes(opt.value));

  const toggleOption = (optVal: string) => {
    const isAlreadySelected = values.includes(optVal);
    const next = isAlreadySelected
      ? values.filter((v) => v !== optVal)
      : [...values, optVal];
    onChange?.(next);
  };

  const removeOption = (optVal: string) => {
    onChange?.(values.filter((v) => v !== optVal));
  };

  const selectAll = () => {
    const allEnabledValues = normalizedOptions
      .filter((opt) => !opt.disabled)
      .map((opt) => opt.value);
    onChange?.([...new Set([...values, ...allEnabledValues])]);
  };

  const clearAll = () => {
    onChange?.([]);
  };

  const filteredOptions = query.trim()
    ? normalizedOptions.filter(
        (opt) =>
          opt.label.toLowerCase().includes(query.toLowerCase().trim()) ||
          (opt.code && opt.code.toLowerCase().includes(query.toLowerCase().trim())) ||
          (opt.desc && opt.desc.toLowerCase().includes(query.toLowerCase().trim())),
      )
    : normalizedOptions;

  const visibleTags = selectedOptions.slice(0, maxTagsDisplay);
  const remainingCount = selectedOptions.length - visibleTags.length;

  return (
    <div
      className={`custom-multiselect-wrap ${className} ${disabled ? "disabled" : ""} ${
        open ? "is-open" : ""
      }`}
      ref={ref}
    >
      <button
        type="button"
        disabled={disabled}
        className={`custom-multiselect-trigger ${open ? "active" : ""}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!disabled) setOpen(!open);
        }}
        aria-label={ariaLabel}
        aria-controls={open ? listboxId : undefined}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <div className="custom-multiselect-tags">
          {selectedOptions.length === 0 ? (
            <span className="custom-multiselect-placeholder">{placeholder}</span>
          ) : (
            <>
              {visibleTags.map((opt) => (
                <span key={opt.value} className="custom-multiselect-tag">
                  {opt.code ? `${opt.code} · ` : ""}
                  {opt.label}
                  <span
                    className="tag-remove"
                    role="button"
                    tabIndex={0}
                    aria-label={`Bỏ chọn ${opt.label}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      removeOption(opt.value);
                    }}
                  >
                    <X size={11} />
                  </span>
                </span>
              ))}
              {remainingCount > 0 && (
                <span className="custom-multiselect-tag-more">+{remainingCount}</span>
              )}
            </>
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
            className="custom-multiselect-dropdown custom-select-dropdown-portal"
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
          >
            {/* Header info & quick action buttons */}
            <div className="custom-multiselect-head">
              <span style={{ fontWeight: 600, color: "#475569" }}>
                Đã chọn <b>{values.length}</b> / {normalizedOptions.length}
              </span>
              <div className="custom-multiselect-actions">
                <button
                  type="button"
                  className="custom-multiselect-action-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    selectAll();
                  }}
                >
                  Chọn tất cả
                </button>
                <span>·</span>
                <button
                  type="button"
                  className="custom-multiselect-action-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    clearAll();
                  }}
                >
                  Bỏ chọn
                </button>
              </div>
            </div>

            {/* Quick Search inside dropdown */}
            <div className="custom-multiselect-search-box">
              <Search size={14} className="search-icon" style={{ color: "#94a3b8" }} />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="Tìm vị trí theo tên, mã hoặc phòng ban..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
              />
            </div>

            {/* List of position options */}
            <div className="custom-multiselect-list">
              {filteredOptions.length === 0 ? (
                <div
                  style={{
                    padding: "16px",
                    textAlign: "center",
                    color: "#94a3b8",
                    fontSize: 12,
                  }}
                >
                  Không tìm thấy vị trí nào phù hợp
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = values.includes(opt.value);

                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={opt.disabled}
                      className={`custom-multiselect-item ${isSelected ? "selected" : ""} ${
                        opt.disabled ? "disabled" : ""
                      }`}
                      role="option"
                      aria-selected={isSelected}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!opt.disabled) toggleOption(opt.value);
                      }}
                    >
                      <div className="custom-multiselect-item-left">
                        <div className="custom-multiselect-checkbox">
                          {isSelected && <Check size={12} strokeWidth={3} />}
                        </div>
                        <div className="custom-multiselect-item-labels">
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            {opt.code && (
                              <span className="custom-multiselect-code-badge">
                                {opt.code}
                              </span>
                            )}
                            <span className="custom-multiselect-item-title">
                              {opt.label}
                            </span>
                          </div>
                          {opt.desc && (
                            <span className="custom-multiselect-item-desc">
                              {opt.desc}
                            </span>
                          )}
                        </div>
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
