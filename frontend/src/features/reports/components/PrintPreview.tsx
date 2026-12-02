import { useRef, useState } from "react";
import { Printer } from "lucide-react";
import { Modal } from "../../../components/ui/Modal";
import type { PrintDocument } from "../lib/print-document";

export function PrintPreview({
  document,
  onClose,
}: {
  document: PrintDocument;
  onClose: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [error, setError] = useState("");

  const handlePrint = () => {
    setError("");
    try {
      if (frame.current?.contentWindow) {
        frame.current.contentWindow.focus();
        frame.current.contentWindow.print();
        return;
      }
    } catch {
      // If sandboxed iframe print is blocked by browser, fallback to popup window
    }

    try {
      const win = window.open("", "_blank");
      if (win) {
        win.document.open();
        win.document.write(document.html);
        win.document.close();
        win.focus();
        setTimeout(() => {
          try {
            win.print();
          } catch {
            setError("Không mở được hộp thoại in. Vui lòng thử lại.");
          }
        }, 300);
        return;
      }
    } catch {
      setError("Không mở được hộp thoại in. Vui lòng kiểm tra chặn popup trình duyệt.");
    }
  };

  return (
    <Modal
      open
      wide
      title="Xem trước bản in"
      description={`A4 ${document.orientation === "landscape" ? "ngang" : "dọc"} · ${document.title}`}
      onClose={onClose}
    >
      <div className="modal-body print-preview-body">
        <iframe
          ref={frame}
          title={document.title}
          srcDoc={document.html}
          sandbox="allow-same-origin allow-scripts allow-modals"
          className="print-preview-frame"
        />
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="modal-footer">
        <button type="button" className="btn" onClick={onClose}>
          Đóng bản in
        </button>
        <button
          type="button"
          className="btn primary"
          onClick={handlePrint}
        >
          <Printer size={16} /> In / Lưu PDF
        </button>
      </div>
    </Modal>
  );
}
