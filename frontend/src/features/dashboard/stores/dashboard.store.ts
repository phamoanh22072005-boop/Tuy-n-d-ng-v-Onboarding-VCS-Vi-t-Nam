import { create } from "zustand";
import type { RecordItem } from "../../../shared/domain";
import { api } from "../../../lib/api";
interface DashboardResponse {
  records: RecordItem[];
  demo: boolean;
  smtpConfigured: boolean;
  aiConfigured: boolean;
}
interface DashboardState extends DashboardResponse {
  loading: boolean;
  error: string;
  load: () => Promise<void>;
  reset: () => void;
}
const initial = {
  records: [] as RecordItem[],
  loading: true,
  error: "",
  demo: false,
  smtpConfigured: false,
  aiConfigured: false,
};
let requestVersion = 0;
export const useData = create<DashboardState>((set) => ({
  ...initial,
  reset: () => {
    requestVersion++;
    set({ ...initial });
  },
  load: async () => {
    const version = ++requestVersion;
    set({ loading: true, error: "" });
    try {
      const result = await api<DashboardResponse>("/dashboard");
      if (version === requestVersion) set({ ...result, loading: false });
    } catch (error) {
      if (version === requestVersion)
        set({ records: [], error: (error as Error).message, loading: false });
    }
  },
}));
