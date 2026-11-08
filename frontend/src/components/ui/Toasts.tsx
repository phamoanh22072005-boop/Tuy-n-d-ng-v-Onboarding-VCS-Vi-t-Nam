import { CheckCircle2, AlertTriangle } from "lucide-react";
import { useToast } from "../../stores/toast.store";

export function Toasts() {
  const items = useToast((s) => s.items);
  return (
    <div className="toasts" role="status">
      {items.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          {t.kind === "error" ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}{" "}
          {t.message}
        </div>
      ))}
    </div>
  );
}
