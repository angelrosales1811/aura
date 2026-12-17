import { useCallback, useEffect, useRef, useState } from "react";
import { navigationSimulatorService } from "../services/navigationSimulatorService";
import { normalizeNavigationSimulation } from "../utils/navigationSimulationModel";

const INITIAL_STATE = {
  loading: false,
  error: null,
  result: null,
  subjectType: null,
  subjectId: null,
};

export default function useNavigationSimulation() {
  const [state, setState] = useState(INITIAL_STATE);
  const sequence = useRef(0);

  const run = useCallback(async (subjectType, subjectId) => {
    const requestSequence = sequence.current + 1;
    sequence.current = requestSequence;
    if (subjectType !== "user" && subjectType !== "role") {
      setState({
        ...INITIAL_STATE,
        error: new Error("El tipo de entidad debe ser usuario o rol."),
      });
      return;
    }
    if (!subjectId) {
      setState({
        ...INITIAL_STATE,
        error: new Error("Selecciona una entidad antes de simular."),
      });
      return;
    }

    setState({
      ...INITIAL_STATE,
      loading: true,
      subjectType,
      subjectId,
    });
    try {
      const response =
        subjectType === "user"
          ? await navigationSimulatorService.getNavigationByUser(subjectId)
          : await navigationSimulatorService.getNavigationByRole(subjectId);
      const result = normalizeNavigationSimulation(
        response,
        subjectType,
        subjectId,
      );
      if (sequence.current === requestSequence) {
        setState({
          loading: false,
          error: null,
          result,
          subjectType,
          subjectId,
        });
      }
    } catch (error) {
      if (sequence.current === requestSequence) {
        setState({
          loading: false,
          error,
          result: null,
          subjectType,
          subjectId,
        });
      }
    }
  }, []);

  const reset = useCallback(() => {
    sequence.current += 1;
    setState(INITIAL_STATE);
  }, []);

  const replaceSnapshot = useCallback((snapshot) => {
    sequence.current += 1;
    setState(snapshot ?? INITIAL_STATE);
  }, []);

  useEffect(
    () => () => {
      sequence.current += 1;
    },
    [],
  );

  return { state, run, reset, replaceSnapshot };
}
