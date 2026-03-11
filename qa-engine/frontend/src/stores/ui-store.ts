/**
 * UI state store — manages sidebar, theme, and global UI preferences.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UiState {
  /** Whether the sidebar is collapsed. */
  sidebarCollapsed: boolean;
  /** Current theme preference. */
  theme: "light" | "dark" | "system";
  /** Toggle sidebar collapsed state. */
  toggleSidebar: () => void;
  /** Set sidebar collapsed state. */
  setSidebarCollapsed: (collapsed: boolean) => void;
  /** Set theme preference. */
  setTheme: (theme: "light" | "dark" | "system") => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      theme: "system",
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) =>
        set({ sidebarCollapsed: collapsed }),
      setTheme: (theme) =>
        set({ theme }),
    }),
    {
      name: "qa-engine-ui",
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        theme: state.theme,
      }),
    }
  )
);
