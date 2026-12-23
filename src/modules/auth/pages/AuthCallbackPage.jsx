import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

import { getMyProfile, googleCallback } from "../authService";

import { useAuthStore } from "../../../services/auth/authStore";
import { beginIdleSession } from "../../../services/auth/idleSession";

export default function AuthCallbackPage() {
  const navigate = useNavigate();

  const setAuth = useAuthStore((state) => state.setAuth);
  const processedRef = useRef(false);

  useEffect(() => {
    if (processedRef.current) {
      return;
    }

    processedRef.current = true;
    const processLogin = async () => {
      try {
        const hash = window.location.hash.substring(1);

        const params = new URLSearchParams(hash);

        const accessToken = params.get("access_token");

        if (!accessToken) {
          navigate("/login");
          return;
        }

        const auth = await googleCallback(accessToken);

        const profile = await getMyProfile(auth.accessToken);

        beginIdleSession();
        setAuth({
          user: profile,
          token: auth.accessToken,
          refreshToken: auth.refreshToken,
        });

        navigate("/panel", { replace: true });
      } catch (error) {
        console.error(error);

        navigate("/login");
      }
    };

    processLogin();
  }, [navigate, setAuth]);

  return (
    <div className="auth-callback-page">
      <span className="loader loader-inline" aria-hidden="true" />
      Procesando autenticación con Google...
    </div>
  );
}
