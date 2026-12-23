import { RouterProvider } from "react-router-dom";
import { router } from "../router";

import { useEffect, useRef } from "react";

import {
  getMyProfile,
  refreshToken as refreshAuthToken,
} from "../modules/auth/authService";
import { useAuthStore } from "../services/auth/authStore";

import { getMyMenu } from "../services/menu/menuService";
import { useMenuStore } from "../services/menu/menuStore";
import GlobalLoadingIndicator from "../shared/components/GlobalLoadingIndicator";
import TooltipLayer from "../shared/components/TooltipLayer";

export default function App() {
  const setAuth = useAuthStore((state) => state.setAuth);
  const logout = useAuthStore((state) => state.logout);
  const setSessionStatus = useAuthStore(
    (state) => state.setSessionStatus,
  );
  const setMenus = useMenuStore((state) => state.setMenus);
  const clearMenus = useMenuStore((state) => state.clearMenus);

  const token = useAuthStore((state) => state.token);
  const refreshToken = useAuthStore((state) => state.refreshToken);

  const backgroundRef = useRef(null);

  useEffect(() => {
    if (!backgroundRef.current || !window.VANTA) return;

    const effect = window.VANTA.WAVES({
      el: backgroundRef.current,

      mouseControls: true,
      touchControls: true,
      gyroControls: false,

      color: 0x0f172a,
      shininess: 35,
      waveHeight: 18,
      waveSpeed: 0.6,
      zoom: 0.9,
    });

    return () => {
      effect?.destroy();
    };
  }, []);

  useEffect(() => {
    let active = true;

    if (!token) {
      logout();
      clearMenus();

      return () => {
        active = false;
      };
    }

    setSessionStatus("checking");
    clearMenus();

    async function bootstrap() {
      let activeToken = token;
      let activeRefreshToken = refreshToken;
      let profile;

      try {
        try {
          profile = await getMyProfile(activeToken);
        } catch (error) {
          if (!active || useAuthStore.getState().token !== token) return;
          if (!refreshToken) {
            throw error;
          }

          const refreshedAuth = await refreshAuthToken(refreshToken);
          activeToken = refreshedAuth.accessToken ?? refreshedAuth.token;
          activeRefreshToken =
            refreshedAuth.refreshToken ?? activeRefreshToken;

          if (!activeToken) {
            throw new Error("El servidor no devolvió un token válido");
          }

          if (!active || useAuthStore.getState().token !== token) return;
          profile = await getMyProfile(activeToken);
        }

        if (!active || useAuthStore.getState().token !== token) return;

        setAuth({
          user: profile,
          token: activeToken,
          refreshToken: activeRefreshToken,
        });

        try {
          const menu = await getMyMenu(activeToken);
          if (!active) return;
          setMenus(menu);
        } catch (error) {
          if (!active) return;
          console.error("[MENU]", error);
          clearMenus();
        }
      } catch (error) {
        if (!active) return;
        console.error("[SESSION]", error);
        clearMenus();
        logout();
      }
    }

    bootstrap();

    return () => {
      active = false;
    };
  }, [
    token,
    refreshToken,
    setAuth,
    logout,
    setSessionStatus,
    setMenus,
    clearMenus,
  ]);

  return (
    <>
      <div ref={backgroundRef} className="dynamic-background" />

      <RouterProvider router={router} />
      <TooltipLayer />
      <GlobalLoadingIndicator />
    </>
  );
}
