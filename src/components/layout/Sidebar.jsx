import { useEffect, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";

import { useAuthStore } from "../../services/auth/authStore";
import { useMenuStore } from "../../services/menu/menuStore";

import { logout as logoutApi } from "../../modules/auth/authService";
import { formatRoleName } from "../../shared/utils/formatRoleName";
import { getSingleMenuItem } from "../../shared/utils/getSingleMenuItem";

import IconRenderer from "../../shared/components/IconRenderer";

export default function Sidebar() {
  const [expanded, setExpanded] = useState(true);
  const [pinned, setPinned] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 1024);
  const [openMenuId, setOpenMenuId] = useState(null);

  const navigate = useNavigate();
  const location = useLocation();

  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const logout = useAuthStore((state) => state.logout);
  const sessionStatus = useAuthStore((state) => state.sessionStatus);

  const menus = useMenuStore((state) => state.menus ?? []);
  const roleTitle =
    sessionStatus === "authenticated" ? formatRoleName(user?.roles?.[0]) : "";

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth <= 1024;

      setIsMobile(mobile);

      if (mobile) {
        setExpanded(false);
      }
    };

    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (isMobile) return;

    const timer = setTimeout(() => {
      if (!pinned) {
        setExpanded(false);
      }
    }, 3000);

    return () => clearTimeout(timer);
  }, [pinned, isMobile]);

  // Apertura automática
  useEffect(() => {
    const parentMenu = menus.find((menu) =>
      menu.items?.some((item) => item.route === location.pathname),
    );

    setOpenMenuId(parentMenu?.id ?? null);
  }, [location.pathname, menus]);

  const handleMouseEnter = () => {
    if (!pinned) {
      setExpanded(true);
    }
  };

  const handleMouseLeave = () => {
    if (!pinned) {
      setExpanded(false);
    }
  };

  const handleMenuNavigation = () => {
    if (isMobile) {
      setExpanded(false);
    }
  };

  const handleHomeNavigation = () => {
    navigate("/");
    handleMenuNavigation();
  };

  const handleLogin = () => {
    navigate("/login");
    handleMenuNavigation();
  };

  // Acordeón
  const toggleMenu = (menuId) => {
    setOpenMenuId((currentMenuId) =>
      currentMenuId === menuId ? null : menuId,
    );
  };

  const handleLogout = async () => {
    try {
      if (token) {
        await logoutApi(token);
      }
    } catch (error) {
      console.error("[LOGOUT]", error);
    } finally {
      logout();

      useMenuStore.getState().clearMenus();

      navigate("/");
    }
  };

  return (
    <>
      <button
        className={`mobile-pin ${expanded ? "open" : ""}`}
        onClick={() => setExpanded((prev) => !prev)}
      >
        📌
      </button>

      {isMobile && expanded && (
        <div className="sidebar-overlay" onClick={() => setExpanded(false)} />
      )}

      <aside
        className={`
          sidebar
          ${expanded ? "expanded" : "collapsed"}
          ${isMobile ? "mobile" : ""}
        `}
        onMouseEnter={!isMobile ? handleMouseEnter : undefined}
        onMouseLeave={!isMobile ? handleMouseLeave : undefined}
      >
        <div className="sidebar-header">
          {expanded && <div className="sidebar-title">{roleTitle}</div>}

          <button
            className={`pin-btn ${pinned ? "active" : ""}`}
            onClick={() => setPinned((prev) => !prev)}
          >
            📌
          </button>
        </div>

        <nav className="sidebar-nav">
          {sessionStatus === "unauthenticated" && (
            <button
              type="button"
              className={`sidebar-link sidebar-home ${location.pathname === "/" ? "active" : ""}`}
              onClick={handleHomeNavigation}
              aria-current={location.pathname === "/" ? "page" : undefined}
            >
              <span className="sidebar-icon">
                <IconRenderer name="home" />
              </span>
              {expanded && <span className="sidebar-text">Inicio</span>}
            </button>
          )}

          {menus.map((menu) => {
            const isOpen = openMenuId === menu.id;
            const singleItem = getSingleMenuItem(menu);
            const hasRoute =
              typeof singleItem?.route === "string" &&
              singleItem.route.trim().length > 0;

            return (
              // Grupo principal
              <div key={menu.id} className="sidebar-section">
                {singleItem && hasRoute ? (
                  <NavLink
                    to={singleItem.route}
                    onClick={handleMenuNavigation}
                    aria-label={!expanded ? menu.name : undefined}
                    className={({ isActive }) =>
                      `sidebar-link sidebar-group-btn${isActive ? " active" : ""}`
                    }
                  >
                    <span className="sidebar-icon">
                      <IconRenderer name={menu.icon} />
                    </span>
                    {expanded && (
                      <span className="sidebar-text">{menu.name}</span>
                    )}
                  </NavLink>
                ) : (
                  <button
                    type="button"
                    className={`sidebar-link sidebar-group-btn ${isOpen ? "open" : ""}`}
                    onClick={() => toggleMenu(menu.id)}
                    aria-label={!expanded ? menu.name : undefined}
                    aria-expanded={singleItem ? undefined : expanded && isOpen}
                    disabled={Boolean(singleItem)}
                    title={
                      singleItem ? "Ruta del elemento no disponible" : undefined
                    }
                  >
                    <span className="sidebar-icon">
                      <IconRenderer name={menu.icon} />
                    </span>

                    {expanded && (
                      <>
                        <span className="sidebar-text">{menu.name}</span>
                        {!singleItem && (
                          <span className="sidebar-arrow">
                            {isOpen ? "▼" : "▶"}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                )}

                {!singleItem &&
                  expanded &&
                  isOpen &&
                  menu.items?.length > 0 && (
                    // Submenús
                    <div className="sidebar-submenu-container">
                      {menu.items.map((item) => (
                        <NavLink
                          key={item.id}
                          to={item.route}
                          onClick={handleMenuNavigation}
                          className={({ isActive }) =>
                            isActive
                              ? "sidebar-link sidebar-submenu active"
                              : "sidebar-link sidebar-submenu"
                          }
                        >
                          <span className="sidebar-icon">
                            <IconRenderer name={item.icon} />
                          </span>

                          <span className="sidebar-text">{item.name}</span>
                        </NavLink>
                      ))}
                    </div>
                  )}
              </div>
            );
          })}

          <div className="sidebar-divider" />

          {sessionStatus === "authenticated" ? (
            <button
              type="button"
              className="sidebar-link sidebar-logout"
              onClick={handleLogout}
            >
              <span className="sidebar-icon">
                <IconRenderer name="log-out" />
              </span>

              {expanded && <span className="sidebar-text">Cerrar Sesión</span>}
            </button>
          ) : (
            <button
              type="button"
              className="sidebar-link sidebar-login"
              onClick={handleLogin}
              disabled={sessionStatus === "checking"}
            >
              <span className="sidebar-icon">
                <IconRenderer name="square-arrow-right-enter" />
              </span>

              {expanded && (
                <span className="sidebar-text">
                  {sessionStatus === "checking"
                    ? "Validando sesión..."
                    : "Iniciar Sesión"}
                </span>
              )}
            </button>
          )}
        </nav>
      </aside>
    </>
  );
}
