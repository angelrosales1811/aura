import { RouterProvider } from "react-router-dom";
import { router } from "../router";

import { useEffect, useRef } from "react";

import { getMyProfile } from "../modules/auth/authService";
import { useAuthStore } from "../services/auth/authStore";

import { getMyMenu } from "../services/menu/menuService";
import { useMenuStore } from "../services/menu/menuStore";

export default function App() {
  const setUser = useAuthStore((state) => state.setUser);
  const setMenus = useMenuStore((state) => state.setMenus);
  const clearMenus = useMenuStore((state) => state.clearMenus);

  const token = useAuthStore((state) => state.token);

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
      setUser(null);
      clearMenus();

      return () => {
        active = false;
      };
    }

    clearMenus();

    async function bootstrap() {
      try {
        const profile = await getMyProfile(token);
        if (!active) return;
        setUser(profile);

        const menu = await getMyMenu(token);
        if (!active) return;
        setMenus(menu);
      } catch (error) {
        if (!active) return;
        console.error(error);
        clearMenus();
      }
    }

    bootstrap();

    return () => {
      active = false;
    };
  }, [token, setUser, setMenus, clearMenus]);

  return (
    <>
      <div ref={backgroundRef} className="dynamic-background" />

      <RouterProvider router={router} />
    </>
  );
}
