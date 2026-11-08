import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useUI = create<{
  sidebar: boolean;
  setSidebar: (v: boolean) => void;
}>()(
  persist((set) => ({ sidebar: true, setSidebar: (sidebar) => set({ sidebar }) }), {
    name: "vcs-ui-preferences",
  }),
);
