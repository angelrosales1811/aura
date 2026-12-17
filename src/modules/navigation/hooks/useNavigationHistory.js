import { useCallback, useEffect, useRef, useState } from "react";
import { normalizeAuditPage } from "../../../shared/utils/auditModel";
import { collectPaginatedRecords } from "../../../shared/utils/collectPaginatedRecords";
import { filterOptionsByApplication } from "../../../shared/utils/filterOptionsByApplication";
import { getNavigationHistory } from "../services/navigationHistoryService";

export default function useNavigationHistory(applicationId) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({
    applicationId: "",
    loading: false,
    error: null,
    data: null,
    progress: null,
    incomplete: false,
    unassignedCount: 0,
  });
  const sequence = useRef(0);

  useEffect(() => {
    const requestId = ++sequence.current;
    if (!applicationId) {
      setState({
        applicationId: "",
        loading: false,
        error: null,
        data: null,
        progress: null,
        incomplete: false,
        unassignedCount: 0,
      });
      return undefined;
    }
    const controller = new AbortController();
    setState({
      applicationId,
      loading: true,
      error: null,
      data: null,
      progress: null,
      incomplete: false,
      unassignedCount: 0,
    });
    collectPaginatedRecords({
      signal: controller.signal,
      getId: (event) => event.id,
      loadPage: async (query, signal) =>
        normalizeAuditPage(
          await getNavigationHistory({ ...query, action: "" }, signal),
        ),
      onProgress: (progress) => {
        if (sequence.current === requestId) {
          setState((current) => ({ ...current, progress }));
        }
      },
    })
      .then(({ records, incomplete }) => {
        if (sequence.current === requestId) {
          setState({
            applicationId,
            loading: false,
            error: null,
            data: filterOptionsByApplication(records, applicationId),
            progress: null,
            incomplete,
            unassignedCount: records.filter(
              (event) =>
                event.applicationId == null ||
                String(event.applicationId).trim() === "",
            ).length,
          });
        }
      })
      .catch((error) => {
        if (sequence.current === requestId && error?.name !== "AbortError") {
          setState({
            applicationId,
            loading: false,
            error,
            data: null,
            progress: null,
            incomplete: false,
            unassignedCount: 0,
          });
        }
      });
    return () => {
      sequence.current += 1;
      controller.abort();
    };
  }, [applicationId, revision]);

  return {
    state:
      state.applicationId === applicationId
        ? state
        : {
            applicationId,
            loading: Boolean(applicationId),
            error: null,
            data: null,
            progress: null,
            incomplete: false,
            unassignedCount: 0,
          },
    refresh: useCallback(() => setRevision((value) => value + 1), []),
  };
}
