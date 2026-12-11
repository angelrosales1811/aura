import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../../services/auth/authStore";
import IconRenderer from "../../../shared/components/IconRenderer";

export default function Hero() {
  const navigate = useNavigate();
  const sessionStatus = useAuthStore((state) => state.sessionStatus);

  return (
    <main className="app-container">
      <section
        className="hero"
        style={{
          maxWidth: "900px",
        }}
      >
        <div
          className="card"
          style={{
            width: "100%",
            maxWidth: "780px",
            padding: "2rem 2.5rem",
          }}
        >
          <span
            className="hero-badge"
            style={{
              marginBottom: "1.25rem",
            }}
          >
            AURA
            <br />
            Identity & Access Management
          </span>

          <h2
            style={{
              margin: "0",
              lineHeight: "1.2",
            }}
          >
            <span
              style={{
                color: "#5db1e2",
                textShadow: "0 0 12px rgba(93,132,226,0.45)",
              }}
            >
              A
            </span>
            dministración de{" "}
            <span
              style={{
                color: "#5db1e2",
                textShadow: "0 0 12px rgba(93,132,226,0.45)",
              }}
            >
              U
            </span>
            suarios
            <br />
            <span
              style={{
                color: "#5db1e2",
                textShadow: "0 0 12px rgba(93,132,226,0.45)",
              }}
            >
              R
            </span>
            oles y{" "}
            <span
              style={{
                color: "#5db1e2",
                textShadow: "0 0 12px rgba(93,132,226,0.45)",
              }}
            >
              A
            </span>
            ccesos
          </h2>

          {sessionStatus === "unauthenticated" && (
            <div
              className="hero-actions"
              style={{
                marginTop: "1.75rem",
                marginBottom: 0,
              }}
            >
              <button
                className="login-submit-btn hero-login-btn"
                onClick={() => navigate("/login")}
              >
                <span className="login-button-icon">
                  <IconRenderer name="square-arrow-right-enter" />
                </span>
                Iniciar
              </button>
            </div>
          )}
        </div>

        <span
          className="hero-copy"
          style={{
            marginTop: "1rem",
          }}
        >
          © 2026{" "}
          <span
            style={{
              color: "#5db1e2",
              textShadow: "0 0 12px rgba(93,132,226,0.45)",
            }}
          >
            AURA
          </span>
          <br />
          Todos los derechos reservados.
        </span>
      </section>
    </main>
  );
}
