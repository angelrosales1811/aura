import { useCallback, useEffect, useRef, useState } from "react";
import { loadNavigationHistory } from "../services/navigationHistoryService";

export default function useNavigationHistory(filters) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({
    filters: null,
    loading: false,
    error: null,
    data: null,
    progress: null,
    incomplete: false,
  });
  const sequence = useRef(0);

  useEffect(() => {
    const requestId = ++sequence.current;
    if (!filters) {
      setState({
        filters: null,
        loading: false,
        error: null,
        data: null,
        progress: null,
        incomplete: false,
      });
      return undefined;
    }
    const controller = new AbortController();
    setState({
      filters,
      loading: true,
      error: null,
      data: null,
      progress: null,
      incomplete: false,
    });
    loadNavigationHistory(filters, controller.signal, (progress) => {
      if (sequence.current === requestId) {
        setState((current) => ({ ...current, progress }));
      }
    })
      .then(({ records, incomplete }) => {
        if (sequence.current === requestId) {
          setState({
            filters,
            loading: false,
            error: null,
            data: records,
            progress: null,
            incomplete,
          });
        }
      })
      .catch((error) => {
        if (sequence.current === requestId && error?.name !== "AbortError") {
          setState({
            filters,
            loading: false,
            error,
            data: null,
            progress: null,
            incomplete: false,
          });
        }
      });
    return () => {
      sequence.current += 1;
      controller.abort();
    };
  }, [filters, revision]);

  return {
    state:
      state.filters === filters
        ? state
        : {
            filters,
            loading: Boolean(filters),
            error: null,
            data: null,
            progress: null,
            incomplete: false,
          },
    refresh: useCallback(() => setRevision((value) => value + 1), []),
  };
}
