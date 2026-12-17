import { useEffect, useState } from "react";
import { navigationSimulatorService } from "../services/navigationSimulatorService";

export default function useRolesForApplication(applicationId) {
  const [state, setState] = useState({
    applicationId: "",
    roles: [],
    loading: false,
    error: null,
  });

  useEffect(() => {
    if (!applicationId) {
      setState({
        applicationId: "",
        roles: [],
        loading: false,
        error: null,
      });
      return undefined;
    }

    let active = true;
    const scope = String(applicationId);
    setState({
      applicationId: scope,
      roles: [],
      loading: true,
      error: null,
    });
    navigationSimulatorService
      .getRolesForApplication(scope)
      .then((roles) => {
        if (active) {
          setState({
            applicationId: scope,
            roles,
            loading: false,
            error: null,
          });
        }
      })
      .catch((error) => {
        if (active) {
          setState({
            applicationId: scope,
            roles: [],
            loading: false,
            error,
          });
        }
      });
    return () => {
      active = false;
    };
  }, [applicationId]);

  return {
    roles: state.applicationId === String(applicationId ?? "") ? state.roles : [],
    loading:
      Boolean(applicationId) &&
      state.applicationId === String(applicationId) &&
      state.loading,
    error:
      state.applicationId === String(applicationId ?? "")
        ? state.error
        : null,
  };
}
