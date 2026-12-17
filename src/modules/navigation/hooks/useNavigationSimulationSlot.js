import { useCallback, useMemo, useState } from "react";
import { getApplicationOptionLabel } from "../../../shared/utils/filterOptionsByApplication";
import useNavigationSimulation from "./useNavigationSimulation";
import useRolesForApplication from "./useRolesForApplication";
import {
  filterNavigationSimulation,
  UNIDENTIFIED_APPLICATION,
} from "../utils/navigationSimulationModel";

export default function useNavigationSimulationSlot(applications) {
  const [subjectType, setSubjectType] = useState("user");
  const [subjectId, setSubjectId] = useState("");
  const [roleApplicationId, setRoleApplicationId] = useState("");
  const [applicationFilterId, setApplicationFilterId] = useState("");
  const { state, run, reset, replaceSnapshot } = useNavigationSimulation();
  const roleState = useRolesForApplication(roleApplicationId);

  const applicationFilterOptions = useMemo(
    () =>
      (state.result?.applications ?? []).map((application) => {
        const catalogApplication = applications.find(
          (option) =>
            String(option.id) === String(application.applicationId ?? ""),
        );
        return {
          ...application,
          label:
            application.applicationId === null
              ? "Aplicación no identificada"
              : catalogApplication
                ? getApplicationOptionLabel(catalogApplication)
                : String(application.applicationId),
        };
      }),
    [applications, state.result],
  );
  const visibleResult = useMemo(
    () => filterNavigationSimulation(state.result, applicationFilterId),
    [state.result, applicationFilterId],
  );

  const chooseSubjectType = useCallback(
    (nextType) => {
      if (nextType === subjectType) return;
      setSubjectType(nextType);
      setSubjectId("");
      setApplicationFilterId("");
      reset();
    },
    [reset, subjectType],
  );

  const chooseSubject = useCallback(
    (nextId) => {
      setSubjectId(nextId);
      setApplicationFilterId("");
      reset();
    },
    [reset],
  );

  const chooseRoleApplication = useCallback(
    (nextId) => {
      setRoleApplicationId(nextId);
      setSubjectId("");
      setApplicationFilterId("");
      reset();
    },
    [reset],
  );

  const clear = useCallback(() => {
    setSubjectId("");
    setRoleApplicationId("");
    setApplicationFilterId("");
    reset();
  }, [reset]);

  const snapshot = useCallback(
    () => ({
      subjectType,
      subjectId,
      roleApplicationId,
      applicationFilterId,
      simulationState: state,
    }),
    [applicationFilterId, roleApplicationId, state, subjectId, subjectType],
  );

  const restore = useCallback(
    (nextSnapshot) => {
      setSubjectType(nextSnapshot.subjectType);
      setSubjectId(nextSnapshot.subjectId);
      setRoleApplicationId(nextSnapshot.roleApplicationId);
      setApplicationFilterId(nextSnapshot.applicationFilterId);
      replaceSnapshot(nextSnapshot.simulationState);
    },
    [replaceSnapshot],
  );

  const swapWith = useCallback(
    (otherSlot) => {
      const current = snapshot();
      const other = otherSlot.snapshot();
      restore(other);
      otherSlot.restore(current);
    },
    [restore, snapshot],
  );

  return {
    subjectType,
    subjectId,
    roleApplicationId,
    applicationFilterId,
    applicationFilterOptions,
    visibleResult,
    state,
    roles: roleState.roles,
    rolesLoading: roleState.loading,
    rolesError: roleState.error,
    setApplicationFilterId,
    setSubjectType: chooseSubjectType,
    setSubjectId: chooseSubject,
    setRoleApplicationId: chooseRoleApplication,
    run: () => run(subjectType, subjectId),
    clear,
    snapshot,
    restore,
    swapWith,
    unidentifiedApplicationValue: UNIDENTIFIED_APPLICATION,
  };
}
