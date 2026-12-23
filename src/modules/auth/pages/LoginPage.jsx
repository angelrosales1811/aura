import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { getGoogleAuthUrl, getMyProfile, login } from "../authService";

import { useAuthStore } from "../../../services/auth/authStore";
import { beginIdleSession } from "../../../services/auth/idleSession";
import IconRenderer from "../../../shared/components/IconRenderer";
import ActionDialog from "../../../shared/components/ActionDialog";

export default function LoginPage() {
  const navigate = useNavigate();

  const setAuth = useAuthStore((state) => state.setAuth);

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  async function handleGoogleLogin() {
    console.log("handleGoogleLogin");
    try {
      setLoading(true);

      const response = await getGoogleAuthUrl();

      const url = new URL(response.authUrl);

      console.log("=== AURA GOOGLE OAUTH ===");

      console.log("Proveedor:", url.origin);

      console.log("Redirect solicitado:", url.searchParams.get("redirect_to"));

      console.log("=========================");

      window.location.href = response.authUrl;
    } catch (error) {
      setErrorMessage(error.message);
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();

    setLoading(true);

    try {
      const auth = await login(form);

      const profile = await getMyProfile(auth.accessToken);

      beginIdleSession();
      setAuth({
        user: profile,
        token: auth.accessToken,
        refreshToken: auth.refreshToken,
      });

      navigate("/panel", { replace: true });
    } catch (error) {
      setErrorMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <div className="login-header">
          <h1>Iniciar Sesión</h1>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          <div className="input-group">
            <label>Correo Electrónico</label>

            <input
              type="email"
              placeholder="correo@ejemplo.com"
              value={form.email}
              onChange={(e) =>
                setForm({
                  ...form,
                  email: e.target.value,
                })
              }
            />
          </div>

          <div className="input-group">
            <label>Contraseña</label>

            <input
              type="password"
              placeholder="••••••••"
              value={form.password}
              onChange={(e) =>
                setForm({
                  ...form,
                  password: e.target.value,
                })
              }
            />
          </div>

          <button className="login-submit-btn" disabled={loading} type="submit">
            <span className="login-button-icon">
              <IconRenderer name="square-arrow-right-enter" />
            </span>
            {loading ? "Validando credenciales..." : "Ingresar"}
          </button>

          <button
            className="login-submit-btn "
            disabled={loading}
            type="button"
            onClick={handleGoogleLogin}
          >
            <span className="login-button-icon">
              <IconRenderer name="mail" />
            </span>
            Iniciar con Google
          </button>
        </form>

        {/* <div className="login-footer">Sistema IAM + RBAC</div> */}
      </div>
      {errorMessage !== null && (
        <ActionDialog
          title="Error de inicio de sesión"
          message={errorMessage}
          onConfirm={() => setErrorMessage(null)}
        />
      )}
    </main>
  );
}
