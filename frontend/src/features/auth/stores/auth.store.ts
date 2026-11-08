import { useData } from "../../dashboard/stores/dashboard.store";
import { create } from "zustand";
import type { User } from "../../../shared/domain";
import { api } from "../../../lib/api";

export interface AuthState {
  user: User | null;
  permissions: Record<string, Record<string, boolean>>;
  loading: boolean;
  load: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  permissions: {},
  loading: true,
  load: async () => {
    try {
      const result = await api("/auth/me");
      set({ ...result, loading: false });
    } catch {
      useData.getState().reset();
      set({ user: null, permissions: {}, loading: false });
    }
  },
  login: async (username, password) => {
    useData.getState().reset();
    await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    const result = await api("/auth/me");
    set({ ...result, loading: false });
  },
  logout: async () => {
    await api("/auth/logout", { method: "POST" });
    useData.getState().reset();
    set({ user: null, permissions: {} });
  },
}));
