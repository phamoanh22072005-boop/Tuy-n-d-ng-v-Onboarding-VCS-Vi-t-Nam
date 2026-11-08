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
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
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
          sandbox="allow-same-origin allow-modals"
          onLoad={() => setReady(true)}
          className="print-preview-frame"
        />
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="modal-footer">
        <button className="btn" onClick={onClose}>
          Đóng bản in
        </button>
        <button
          className="btn primary"
          disabled={!ready}
          onClick={() => {
            try {
              frame.current?.contentWindow?.focus();
              frame.current?.contentWindow?.print();
            } catch {
              setError("Không mở được hộp thoại in. Vui lòng thử lại.");
            }
          }}
        >
          <Printer size={16} /> In / Lưu PDF
        </button>
      </div>
    </Modal>
  );
}
