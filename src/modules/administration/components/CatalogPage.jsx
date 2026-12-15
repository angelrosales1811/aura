import { useEffect, useRef, useState } from "react";
import CatalogTable from "../../../shared/components/CatalogTable";
import CatalogModal from "../../../shared/components/CatalogModal";
import StatusConfirmModal from "../../../shared/components/StatusConfirmModal";
import { CATALOG_SCHEMAS } from "../config/catalogSchemas";
import useCatalogCrud from "../hooks/useCatalogCrud";
import { catalogServices } from "../services/catalogServices";
import { useAuthStore } from "../../../services/auth/authStore";
import { useSnackbar } from "../../../shared/components/Snackbar";
import { getCatalogPermissions } from "../../../shared/utils/iamPermissions";

export default function CatalogPage({ catalogType }) {
  const schema = CATALOG_SCHEMAS[catalogType];
  const crud = useCatalogCrud(catalogType);
  const [modal, setModal] = useState(null);
  const [statusRecord, setStatusRecord] = useState(null);
  const [options, setOptions] = useState({ applications: [], modules: [] });
  const [selectedApplicationId, setSelectedApplicationId] = useState("");
  const [optionsLoading, setOptionsLoading] = useState(true);
  const snackbar = useSnackbar();
  const snackbarRef = useRef(snackbar);
  snackbarRef.current = snackbar;
  const profile = useAuthStore((state) => state.user);
  const permissions = getCatalogPermissions(profile, catalogType);
  const canCreate = permissions.create;
  const canEdit = permissions.update;
  const canStatus = permissions.status;

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      const results = await Promise.allSettled([
        catalogServices.applications.getAll({ includeInactive: "true" }),
        catalogServices.modules.getAll({ includeInactive: "true" }),
      ]);
      if (!active) return;
      const [applicationsResult, modulesResult] = results;
      const applications = applicationsResult.status === "fulfilled"
        ? applicationsResult.value
        : [];
      const modules = modulesResult.status === "fulfilled"
        ? modulesResult.value
        : [];
      setOptions({ applications, modules });
      setOptionsLoading(false);
      if (applicationsResult.status === "rejected") {
        snackbarRef.current.error(
          "No se pudieron cargar las aplicaciones",
          applicationsResult.reason.message,
        );
      }
      if (modulesResult.status === "rejected") {
        snackbarRef.current.error(
          "No se pudieron cargar los módulos",
          modulesResult.reason.message,
        );
      }
    }
    loadOptions();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (crud.error) snackbar.error("No se pudieron cargar los registros", crud.error);
  }, [crud.error, snackbar]);

  const openModal = (mode, record = null) => {
    const initialRecord =
      mode === "create" && selectedApplicationId
        ? {
            [catalogType === "roles"
              ? "applicationId"
              : "application_id"]: selectedApplicationId,
          }
        : record;

    setModal({ mode, record: initialRecord });
  };

  const submit = async (payload) => {
    try {
      if (modal.mode === "create") await crud.create(payload);
      else await crud.update(modal.record.id, payload);
      snackbar.success(
        modal.mode === "create" ? "Registro creado" : "Registro actualizado",
        modal.mode === "create"
          ? `El ${schema.label.toLowerCase()} se creó correctamente.`
          : `El ${schema.label.toLowerCase()} se actualizó correctamente.`,
      );
      setModal(null);
    } catch (requestError) {
      snackbar.error(
        modal.mode === "create" ? "No se pudo crear" : "No se pudo actualizar",
        requestError.message,
      );
      throw requestError;
    }
  };

  const confirmStatus = async (active) => {
    try {
      await crud.updateStatus(statusRecord.id, active);
      snackbar.success(
        active ? "Registro reactivado" : "Registro desactivado",
        active
          ? `El ${schema.label.toLowerCase()} quedó activo.`
          : `El ${schema.label.toLowerCase()} quedó inactivo.`,
      );
      setStatusRecord(null);
    } catch (requestError) {
      snackbar.error("No se pudo cambiar el estado", requestError.message);
    }
  };

  return (
    <div className="catalog-page">
      <CatalogTable
        data={crud.records}
        catalogType={catalogType}
        loading={crud.loading}
        applications={options.applications}
        applicationsLoading={optionsLoading}
        applicationScopeId={selectedApplicationId}
        selectedApplicationId={selectedApplicationId}
        onApplicationSelectionChange={setSelectedApplicationId}
        onView={(record) => openModal("view", record)}
        onEdit={(record) => openModal("edit", record)}
        onStatus={(record) => setStatusRecord(record)}
        canEdit={canEdit}
        canStatus={canStatus}
        onRefresh={() => {
          crud.refresh().then((success) => {
            if (success) snackbar.info("Tabla actualizada", "Los registros se cargaron correctamente.");
          });
        }}
        onCreate={() => openModal("create")}
        canCreate={canCreate}
        createLabel={schema.label}
      />

      {modal && (
        <CatalogModal
          isOpen
          mode={modal.mode}
          catalogType={catalogType}
          record={modal.record}
          options={options}
          loading={crud.loading}
          saving={crud.saving}
          onClose={() => setModal(null)}
          onSubmit={submit}
          getById={crud.getById}
        />
      )}

      {statusRecord && (
        <StatusConfirmModal
          isOpen
          record={statusRecord}
          label={schema.label}
          statusField={schema.statusField}
          saving={crud.saving}
          onClose={() => setStatusRecord(null)}
          onConfirm={() => confirmStatus(!statusRecord.active)}
        />
      )}
    </div>
  );
}
