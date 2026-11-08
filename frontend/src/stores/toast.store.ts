import { create } from "zustand";

export interface Toast {
  message: string;
  kind: "success" | "error";
  id: number;
}

export const useToast = create<{
  items: Toast[];
  show: (message: string, kind?: "success" | "error") => void;
}>((set) => ({
  items: [],
  show: (message, kind = "success") => {
    const id = Math.random() + Date.now();
    set((s) => ({ items: [...s.items, { message, kind, id }] }));
    setTimeout(() => set((s) => ({ items: s.items.filter((t) => t.id !== id) })), 4500);
  },
}));
