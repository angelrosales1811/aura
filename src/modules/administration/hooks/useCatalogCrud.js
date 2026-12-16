import { useCallback, useEffect, useState } from "react";
import { catalogServices } from "../services/catalogServices";

export default function useCatalogCrud(catalogType) {
  const service = catalogServices[catalogType];
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async (params = {}) => {
    if (!service) return;
    setLoading(true);
    setError("");
    try {
      const data = await service.getAll({ includeInactive: "true", ...params });
      setRecords(Array.isArray(data) ? data : []);
      setLoaded(true);
      return true;
    } catch (requestError) {
      setLoaded(false);
      setError(requestError.message);
      return false;
    } finally {
      setLoading(false);
    }
  }, [service]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const getById = useCallback(async (id) => service.getById(id), [service]);

  const create = useCallback(async (payload) => {
    setSaving(true);
    setError("");
    try {
      const created = await service.create(payload);
      await refresh();
      return created;
    } finally {
      setSaving(false);
    }
  }, [refresh, service]);

  const update = useCallback(async (id, payload) => {
    setSaving(true);
    setError("");
    try {
      const updated = await service.update(id, payload);
      await refresh();
      return updated;
    } finally {
      setSaving(false);
    }
  }, [refresh, service]);

  const updateStatus = useCallback(async (id, active) => {
    setSaving(true);
    setError("");
    try {
      const updated = await service.updateStatus(id, active);
      await refresh();
      return updated;
    } finally {
      setSaving(false);
    }
  }, [refresh, service]);

  return {
    records,
    loading,
    loaded,
    saving,
    error,
    refresh,
    getById,
    create,
    update,
    updateStatus,
  };
}
