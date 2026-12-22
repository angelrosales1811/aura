import { createBrowserRouter } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
import Dashboard from "../modules/monitoring/pages/Dashboard";
import ComingSoon from "../system-pages/ComingSoon";
import NotFound from "../system-pages/NotFound";

import { HomePage } from "../modules/homepage";

import {
  Applications,
  Modules,
  Permissions,
  Resources,
  Roles,
} from "../modules/administration";

import AuthCallbackPage from "../modules/auth/pages/AuthCallbackPage";
import LoginPage from "../modules/auth/pages/LoginPage";
import RegisterPage from "../modules/auth/pages/RegisterPage";
import {
  AccessTree,
  NavigationTree,
  UserRoles,
  Users,
  UserSessions,
} from "../modules/users";

import {
  Export,
  MenuItems,
  Menus,
  NavigationHistory,
  NavigationSimulator,
} from "../modules/navigation";
import { AccessRelationships, MenusRelationships } from "../modules/relations";

export const router = createBrowserRouter([
  {
    element: <MainLayout />,
    children: [
      {
        path: "/",
        element: <HomePage />,
      },
      {
        path: "/login",
        element: <LoginPage />,
      },
      {
        path: "/auth/callback",
        element: <AuthCallbackPage />,
      },
      {
        path: "/registro",
        element: <RegisterPage />,
      },
      {
        path: "/monitoreo/panel",
        element: <Dashboard />,
      },
      {
        path: "/usuarios/usuarios",
        element: <Users />,
      },
      {
        path: "/usuarios/roles_usuario",
        element: <UserRoles />,
      },
      {
        path: "/usuarios/sesiones_usuario",
        element: <UserSessions />,
      },
      {
        path: "/usuarios/arbol_acceso",
        element: <AccessTree />,
      },
      {
        path: "/usuarios/arbol_navegacion",
        element: <NavigationTree />,
      },
      {
        path: "/administracion/aplicaciones",
        element: <Applications />,
      },
      {
        path: "/administracion/roles",
        element: <Roles />,
      },
      {
        path: "/administracion/modulos",
        element: <Modules />,
      },
      {
        path: "/administracion/recursos",
        element: <Resources />,
      },
      {
        path: "/administracion/permisos",
        element: <Permissions />,
      },
      {
        path: "/relaciones/accesos",
        element: <AccessRelationships />,
      },
      {
        path: "/relaciones/menus",
        element: <MenusRelationships />,
      },
      {
        path: "/navegacion/menus",
        element: <Menus />,
      },
      {
        path: "/navegacion/elementos_menu",
        element: <MenuItems />,
      },
      {
        path: "/navegacion/simulador_navegacion",
        element: <NavigationSimulator />,
      },
      {
        path: "/navegacion/historial_navegacion",
        element: <NavigationHistory />,
      },
      {
        path: "/navegacion/exportacion",
        element: <Export />,
      },
      {
        path: "/coming-soon",
        element: <ComingSoon />,
      },
      {
        path: "*",
        element: <NotFound />,
      },
    ],
  },
]);
