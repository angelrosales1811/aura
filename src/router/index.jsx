import { createBrowserRouter } from "react-router-dom";
import MainLayout from "../components/layout/MainLayout";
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
  MenuAndElements,
  ModuleAndResources,
  RoleAndMenus,
  RoleAndModules,
  RoleAndPermissions,
  UserAndRoles,
} from "../modules/relations";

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
        path: "/relaciones/usuario_roles",
        element: <UserAndRoles />,
      },
      {
        path: "/relaciones/rol_modulos",
        element: <RoleAndModules />,
      },
      {
        path: "/relaciones/rol_permisos",
        element: <RoleAndPermissions />,
      },
      {
        path: "/relaciones/rol_menus",
        element: <RoleAndMenus />,
      },
      {
        path: "/relaciones/modulo_recursos",
        element: <ModuleAndResources />,
      },
      {
        path: "/relaciones/menu_elementos",
        element: <MenuAndElements />,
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
