import { create } from "zustand";
import { persist } from "zustand/middleware";

export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      refreshToken: null,
      sessionStatus: "checking",

      setAuth: ({ user, token, refreshToken }) =>
        set({
          user,
          token,
          refreshToken,
          isAuthenticated: true,
          sessionStatus: "authenticated",
        }),

      setUser: (user) => set({ user }),

      setSessionStatus: (sessionStatus) => set({ sessionStatus }),

      logout: () =>
        set({
          user: null,
          token: null,
          refreshToken: null,
          isAuthenticated: false,
          sessionStatus: "unauthenticated",
        }),
    }),
    {
      name: "portfolio-auth",
      partialize: ({ user, token, refreshToken }) => ({
        user,
        token,
        refreshToken,
      }),
      merge: (persisted, current) => ({
        ...current,
        ...persisted,
        isAuthenticated: false,
        sessionStatus: "checking",
      }),
    },
  ),
);
