import { create } from "zustand";

interface NotificationStore {
  /**
   * Badges mapped by menu id (e.g. { "buyer-approvals": 8, verifikasi: 3 })
   * Only values > 0 will render a badge in the sidebar.
   */
  badges: Record<string, number>;
  /**
   * Set or update badge count for a single menu item
   */
  setBadge: (menuId: string, count: number) => void;
  /**
   * Bulk update multiple sidebar badge counts at once
   */
  setBadges: (updates: Record<string, number>) => void;
  /**
   * Clear badge for a menu item
   */
  clearBadge: (menuId: string) => void;
  /**
   * Increment badge count
   */
  incrementBadge: (menuId: string, delta?: number) => void;
}

export const useNotificationStore = create<NotificationStore>((set) => ({
  badges: {},

  setBadge: (menuId, count) =>
    set((state) => ({
      badges: {
        ...state.badges,
        [menuId]: count > 0 ? Math.floor(count) : 0,
      },
    })),

  setBadges: (updates) =>
    set((state) => {
      const next = { ...state.badges };
      for (const [key, val] of Object.entries(updates)) {
        next[key] = val > 0 ? Math.floor(val) : 0;
      }
      return { badges: next };
    }),

  clearBadge: (menuId) =>
    set((state) => ({
      badges: {
        ...state.badges,
        [menuId]: 0,
      },
    })),

  incrementBadge: (menuId, delta = 1) =>
    set((state) => {
      const current = state.badges[menuId] || 0;
      const next = current + delta;
      return {
        badges: {
          ...state.badges,
          [menuId]: next > 0 ? Math.floor(next) : 0,
        },
      };
    }),
}));
