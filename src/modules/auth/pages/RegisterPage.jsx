export default function RegisterPage() {
  return (
    <main className="register-page">
      <section className="register-card">
        <header className="login-header">
          <span className="login-badge">AIM_RBCA</span>
          <h1>Registro</h1>
        </header>

        <form className="register-form">
          <div className="form-group">
            <label htmlFor="register-name">Nombre</label>
            <input id="register-name" type="text" placeholder="Nombre" />
          </div>

          <div className="form-group">
            <label htmlFor="register-email">Correo Electrónico</label>
            <input
              id="register-email"
              type="email"
              placeholder="correo@ejemplo.com"
            />
          </div>

          <div className="form-group">
            <label htmlFor="register-password">Contraseña</label>
            <input
              id="register-password"
              type="password"
              placeholder="Contraseña"
            />
          </div>

          <button className="login-submit-btn" type="submit">
            Registrarme
          </button>
        </form>
      </section>
    </main>
  );
}
