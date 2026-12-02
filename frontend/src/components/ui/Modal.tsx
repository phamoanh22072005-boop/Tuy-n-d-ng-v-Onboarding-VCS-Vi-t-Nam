import { useRef, type ReactNode } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  wide = false,
  hideHeader = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
  hideHeader?: boolean;
}) {
  const contentRef = useRef<HTMLDivElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content
          ref={contentRef}
          className={`modal ${wide ? "wide" : ""}`}
          onEscapeKeyDown={event => {
            // Let an open selector consume Escape before dismissing the form.
            if (contentRef.current?.querySelector(".custom-select-wrap.is-open")) event.preventDefault();
          }}
        >
          <div className={hideHeader ? "modal-accessible-label" : "modal-head"}>
            <div>
              <Dialog.Title>{title}</Dialog.Title>
              <Dialog.Description>
                {description || "VCS Talent · Tuyển dụng & Hội nhập"}
              </Dialog.Description>
            </div>
            {!hideHeader && <Dialog.Close className="icon-btn" aria-label="Đóng">
              <X size={20} />
            </Dialog.Close>}
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
