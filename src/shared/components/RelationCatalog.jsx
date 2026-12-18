import { Settings } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { catalogServices } from "../../modules/administration/services/catalogServices";
import { RELATION_SCHEMAS } from "../../modules/relations/config/relationSchemas";
import { useAuthStore } from "../../services/auth/authStore";
import {
  filterOptionsByApplication,
  getApplicationOptionLabel,
  getOptionApplicationId,
} from "../utils/filterOptionsByApplication";
import { formatInputLabel } from "../utils/formatInputLabel";
import { getCatalogPermissions } from "../utils/iamPermissions";
import {
  getAssociatedRelationIds,
  getRelationCreateContext,
  normalizeRelationRecord,
  readRelationDetailQuery,
  readRelationIdentifier,
} from "../utils/normalizeRelationRecord";
import CatalogTable from "./CatalogTable";
import RelationEditor, { formatOptionLabelParts } from "./RelationEditor";
import SelectConfirmModal from "./SelectConfirmModal";
import NumberConfirmModal from "./NumberConfirmModal";
import { getMenuOrderChange } from "../../modules/relations/services/menuElementOrder";
import { useSnackbar } from "./Snackbar";
import StatusConfirmModal from "./StatusConfirmModal";

function parentOptionLabel(option, relationType) {
  if (relationType === "user-roles") {
    return (
      option.email ??
      option.external_name ??
      option.externalName ??
      option.name ??
      option.internal_name ??
      option.id
    );
  }
  if (relationType === "menu-elements") {
    return (
      option.external_name ??
      option.nombre ??
      option.externalName ??
      option.name ??
      option.internal_name ??
      option.id
    );
  }
  return (
    option.external_name ??
    option.externalName ??
    option.name ??
    option.internal_name ??
    option.id
  );
}

export default function RelationCatalog({
  relationType,
  parentLabel,
  parentOptions = [],
  parentOptionsLoading = false,
  loadParentOptions,
  service,
  options = {},
  initialParentId = "",
}) {
  const [parentId, setParentId] = useState(initialParentId);
  const [selectedApplicationId, setSelectedApplicationId] = useState("");
  const [applicationParentOptionsState, setApplicationParentOptionsState] =
    useState({ applicationId: "", options: [], loading: false });
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [readVerified, setReadVerified] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(null);
  const [statusRecord, setStatusRecord] = useState(null);
  const [applicationOptions, setApplicationOptions] = useState(
    options.applications ?? [],
  );
  const [applicationOptionsLoading, setApplicationOptionsLoading] =
    useState(false);
  const snackbar = useSnackbar();
  const snackbarRef = useRef(snackbar);
  snackbarRef.current = snackbar;
  const profile = useAuthStore((state) => state.user);
  const schema = RELATION_SCHEMAS[relationType];
  const requiresLoadedRelations =
    relationType === "menu-elements" || Boolean(schema.createAssociation);
  const requestSequence = useRef(0);
  const parentOptionsSequence = useRef(0);
  const viewRequestSequence = useRef(0);
  const applicationScoped = schema.applicationScoped === true;

  const permissions =
    relationType === "module-resources"
      ? getCatalogPermissions(profile, "modules")
      : relationType === "user-roles"
        ? getCatalogPermissions(profile, "users")
        : relationType === "menu-elements"
          ? getCatalogPermissions(profile, "navigation")
          : getCatalogPermissions(profile, "roles");
  const canRead =
    permissions.read || (relationType === "menu-elements" && readVerified);
  const canCreate = permissions.create;
  const canStatus = permissions.status;

  useEffect(() => {
    if (relationType === "user-roles") {
      setApplicationOptions([]);
      setApplicationOptionsLoading(false);
      return undefined;
    }
    if (Array.isArray(options.applications)) {
      setApplicationOptions(options.applications);
      setApplicationOptionsLoading(false);
      return undefined;
    }

    let active = true;
    setApplicationOptionsLoading(true);
    catalogServices.applications
      .getAll({ includeInactive: "true" })
      .then((applications) => {
        if (active) setApplicationOptions(applications);
      })
      .catch((requestError) => {
        if (active) {
          setApplicationOptions([]);
          snackbarRef.current.error(
            "No se pudieron cargar las aplicaciones",
            requestError.message,
          );
        }
      })
      .finally(() => {
        if (active) setApplicationOptionsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [options.applications, relationType]);

  useEffect(() => {
    const requestId = parentOptionsSequence.current + 1;
    parentOptionsSequence.current = requestId;

    if (!applicationScoped || !selectedApplicationId || !loadParentOptions) {
      setApplicationParentOptionsState({
        applicationId: selectedApplicationId,
        options: [],
        loading: false,
      });
      return undefined;
    }

    let active = true;
    setApplicationParentOptionsState({
      applicationId: selectedApplicationId,
      options: [],
      loading: true,
    });

    Promise.resolve()
      .then(() => loadParentOptions(selectedApplicationId))
      .then((loadedOptions) => {
        if (!active || parentOptionsSequence.current !== requestId) return;
        setApplicationParentOptionsState({
          applicationId: selectedApplicationId,
          options: Array.isArray(loadedOptions) ? loadedOptions : [],
          loading: false,
        });
      })
      .catch((requestError) => {
        if (!active || parentOptionsSequence.current !== requestId) return;
        setApplicationParentOptionsState({
          applicationId: selectedApplicationId,
          options: [],
          loading: false,
        });
        snackbarRef.current.error(
          `No se pudieron cargar ${parentLabel.toLowerCase()}`,
          requestError.message,
        );
      });

    return () => {
      active = false;
    };
  }, [
    applicationScoped,
    loadParentOptions,
    parentLabel,
    selectedApplicationId,
  ]);

  const scopedParentOptions = useMemo(() => {
    if (!applicationScoped || !selectedApplicationId) return [];
    if (loadParentOptions) {
      return applicationParentOptionsState.applicationId ===
        selectedApplicationId
        ? filterOptionsByApplication(
            applicationParentOptionsState.options,
            selectedApplicationId,
          )
        : [];
    }
    return filterOptionsByApplication(parentOptions, selectedApplicationId);
  }, [
    applicationParentOptionsState,
    applicationScoped,
    loadParentOptions,
    parentOptions,
    selectedApplicationId,
  ]);
  const scopedParentOptionsLoading =
    parentOptionsLoading ||
    (applicationScoped &&
      Boolean(selectedApplicationId) &&
      (applicationParentOptionsState.applicationId !== selectedApplicationId ||
        applicationParentOptionsState.loading));

  useEffect(() => {
    if (
      !applicationScoped ||
      !selectedApplicationId ||
      scopedParentOptionsLoading ||
      parentId ||
      scopedParentOptions.length !== 1
    )
      return;
    const [onlyOption] = scopedParentOptions;
    if (onlyOption?.id) {
      setLoading(true);
      setParentId(onlyOption.id);
    }
  }, [
    applicationScoped,
    parentId,
    scopedParentOptions,
    scopedParentOptionsLoading,
    selectedApplicationId,
  ]);

  const handleApplicationSelectionChange = (nextApplicationId) => {
    viewRequestSequence.current += 1;
    requestSequence.current += 1;
    parentOptionsSequence.current += 1;
    setSelectedApplicationId(nextApplicationId);
    setParentId("");
    setRecords([]);
    setLoading(false);
    setModal(null);
    setStatusRecord(null);
    setReadVerified(false);
  };

  const handleParentSelectionChange = (nextParentId) => {
    viewRequestSequence.current += 1;
    requestSequence.current += 1;
    setParentId(nextParentId);
    setRecords([]);
    setReadVerified(false);
    setLoading(Boolean(nextParentId));
    setModal(null);
    setStatusRecord(null);
  };

  const refresh = useCallback(async () => {
    if (!parentId) {
      setRecords([]);
      setLoading(false);
      return true;
    }
    const requestId = requestSequence.current + 1;
    requestSequence.current = requestId;
    setLoading(true);
    try {
      const data = await service.getAll(parentId);
      if (requestSequence.current !== requestId) return false;
      setRecords(
        Array.isArray(data)
          ? data.map((record) => normalizeRelationRecord(record, relationType))
          : [],
      );
      setReadVerified(true);
      return true;
    } catch (requestError) {
      if (requestSequence.current !== requestId) return false;
      setReadVerified(false);
      snackbarRef.current.error(
        "No se pudieron cargar las relaciones",
        requestError.message,
      );
      return false;
    } finally {
      if (requestSequence.current === requestId) setLoading(false);
    }
  }, [parentId, relationType, service]);

  const handleView = async (record) => {
    if (!schema.detailIdField) {
      setModal({ mode: "view", record });
      return;
    }

    const requestId = viewRequestSequence.current + 1;
    viewRequestSequence.current = requestId;
    setModal({ mode: "view", record, loading: true });

    try {
      const relatedId = readRelationIdentifier(record, schema.detailIdField);
      if (!parentId || !relatedId) {
        throw new Error("No se pudo identificar la relación seleccionada.");
      }
      const detailQuery = readRelationDetailQuery(
        record,
        schema.detailQueryFields,
      );
      const detail = await service.getDetails(parentId, relatedId, detailQuery);
      if (viewRequestSequence.current !== requestId) return;
      if (!detail || typeof detail !== "object" || Array.isArray(detail)) {
        throw new Error(
          "La respuesta del detalle de la relación no es válida.",
        );
      }
      setModal({
        mode: "view",
        record: normalizeRelationRecord(detail, relationType, {
          preserveId: true,
        }),
        loading: false,
      });
    } catch (requestError) {
      if (viewRequestSequence.current !== requestId) return;
      setModal(null);
      snackbar.error("No se pudo consultar la relación", requestError.message);
    }
  };

  const closeModal = () => {
    viewRequestSequence.current += 1;
    setModal(null);
  };

  useEffect(() => {
    requestSequence.current += 1;
    setRecords([]);
    setReadVerified(false);
    setModal(null);
    setStatusRecord(null);
  }, [parentId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const effectiveParentOptions = applicationScoped
    ? scopedParentOptions
    : parentOptions;
  const selectedParent = effectiveParentOptions.find(
    (option) => String(option.id) === String(parentId),
  );
  const applicationScopeId =
    getOptionApplicationId(selectedParent) ?? selectedApplicationId;
  const selectedApplication = applicationOptions.find(
    (application) => String(application.id) === String(applicationScopeId),
  );
  const editorOptions = useMemo(() => {
    const parentApplicationId =
      getOptionApplicationId(selectedParent) ?? selectedApplicationId;
    const applicationOptionKeys =
      {
        "role-permissions": ["resources"],
        "role-menus": ["menus"],
        "role-modules": ["modules"],
        "module-resources": ["resources"],
        "menu-elements": ["menuItems"],
      }[relationType] ?? [];
    const scopedOptions = { ...options };

    if (applicationScoped && parentApplicationId) {
      for (const key of applicationOptionKeys) {
        scopedOptions[key] = filterOptionsByApplication(
          options[key],
          parentApplicationId,
        );
      }
      if (relationType === "role-permissions") {
        scopedOptions.applications = applicationOptions.filter(
          (application) =>
            String(application.id) === String(parentApplicationId),
        );
      }
    }

    if (modal?.mode === "create" && relationType === "role-menus") {
      scopedOptions.menus = (scopedOptions.menus ?? []).filter(
        (option) =>
          option.active !== false ||
          modal.disabledOptionIds?.menuId?.includes(String(option.id)),
      );
    }
    return scopedOptions;
  }, [
    applicationOptions,
    applicationScoped,
    modal?.mode,
    modal?.disabledOptionIds,
    options,
    relationType,
    selectedApplicationId,
    selectedParent,
  ]);

  const submitCreate = async (values) => {
    let payload;
    if (relationType === "role-permissions") payload = values;
    if (relationType === "role-menus") payload = { menuId: values.menuId };
    if (relationType === "role-modules")
      payload = { moduleId: values.moduleId };
    if (relationType === "module-resources")
      payload = { resourceId: values.resourceId };
    if (relationType === "user-roles") payload = { roleId: values.roleId };
    if (relationType === "menu-elements")
      payload = {
        menu_item_id: values.menu_item_id,
        ...(values.display_order !== ""
          ? { display_order: values.display_order }
          : {}),
      };
    setSaving(true);
    try {
      await service.create(parentId, payload);
      await refresh();
      snackbar.success(
        "Relación creada",
        "La asociación se creó correctamente.",
      );
      setModal(null);
    } finally {
      setSaving(false);
    }
  };

  const submitCodeChange = async (permissionId) => {
    if (
      !options.permissions?.some(
        (permission) => String(permission.id) === permissionId,
      )
    ) {
      throw new Error("Seleccione un permiso válido.");
    }
    setSaving(true);
    try {
      await service.changeCode(parentId, modal.record, permissionId);
      const refreshed = await refresh();
      if (refreshed) {
        snackbar.success(
          "Permiso actualizado",
          "El código del permiso se cambió correctamente.",
        );
      } else {
        snackbar.info(
          "Permiso actualizado",
          "Actualice la tabla para consultar el nuevo código.",
        );
      }
      setModal(null);
    } finally {
      setSaving(false);
    }
  };

  const submitOrderChange = async (order, conflict) => {
    setSaving(true);
    try {
      await service.changeOrder(parentId, modal.record, order, conflict?.id);
      const refreshed = await refresh();
      if (refreshed) {
        snackbar.success("Orden actualizado", "El orden de visualización se cambió correctamente.");
      } else {
        snackbar.info("Orden actualizado", "Actualice la tabla para consultar el nuevo orden.");
      }
      setModal(null);
    } finally {
      setSaving(false);
    }
  };

  const confirmStatus = async (active) => {
    setSaving(true);
    try {
      const menuItemId =
        relationType === "menu-elements"
          ? readRelationIdentifier(statusRecord, "menu_item_id")
          : undefined;
      if (relationType === "menu-elements" && !menuItemId) {
        throw new Error("No se pudo identificar el elemento de menú asociado.");
      }
      const relationId =
        relationType === "role-modules"
          ? (statusRecord.moduleId ?? statusRecord.module_id ?? statusRecord.id)
          : relationType === "module-resources"
            ? (statusRecord.resourceId ??
              statusRecord.resource_id ??
              statusRecord.id)
            : relationType === "role-permissions"
              ? (statusRecord.resourceId ??
                statusRecord.resource_id ??
                statusRecord.id)
              : relationType === "role-menus"
                ? (statusRecord.menuId ??
                  statusRecord.menu_id ??
                  statusRecord.menu?.id ??
                  statusRecord.id)
                : relationType === "menu-elements"
                  ? menuItemId
                  : statusRecord.id;
      await service.updateStatus(parentId, relationId, active);
      await refresh();
      snackbar.success(
        active ? "Relación reactivada" : "Relación desactivada",
        active
          ? "La asociación quedó activa."
          : "La asociación quedó inactiva.",
      );
      setStatusRecord(null);
    } catch (requestError) {
      snackbar.error("No se pudo cambiar el estado", requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const entityFilter = applicationScoped
    ? {
        label: parentLabel,
        options: scopedParentOptions,
        value: parentId,
        loading: scopedParentOptionsLoading,
        onChange: handleParentSelectionChange,
        labelFor: (option) => parentOptionLabel(option, relationType),
      }
    : undefined;
  const shouldRenderTable = applicationScoped
    ? canRead
    : Boolean(parentId && canRead);

  const openCreate = () => {
    if (!requiresLoadedRelations) {
      setModal({ mode: "create", record: null });
      return;
    }
    try {
      if (schema.createAssociation) {
        const { field, identifier } = schema.createAssociation;
        setModal({
          mode: "create",
          record: null,
          disabledOptionIds: {
            [field]: getAssociatedRelationIds(records, identifier),
          },
        });
        return;
      }
      const { associatedIds, nextOrder } = getRelationCreateContext(
        records,
        "menu_item_id",
        "display_order",
      );
      setModal({
        mode: "create",
        record: null,
        createDefaults: { display_order: nextOrder },
        disabledOptionIds: { menu_item_id: associatedIds },
      });
    } catch (error) {
      snackbar.error("No se pudo abrir la asociación", error.message);
    }
  };

  return (
    <div className="catalog-page">
      {!applicationScoped && (
        <div className="catalog-toolbar">
          <label className="catalog-toolbar__control catalog-toolbar__search">
            <span>{formatInputLabel(parentLabel)}</span>
            <select
              className="catalog-toolbar__field"
              value={parentId}
              onChange={(event) =>
                handleParentSelectionChange(event.target.value)
              }
              disabled={parentOptionsLoading}
            >
              <option value="">Seleccione...</option>
              {parentOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {parentOptionLabel(option, relationType)}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {shouldRenderTable ? (
        <CatalogTable
          data={parentId ? records : []}
          catalogType={relationType}
          applications={applicationOptions}
          applicationsLoading={applicationOptionsLoading}
          applicationScopeId={applicationScopeId}
          selectedApplicationId={
            applicationScoped ? selectedApplicationId : undefined
          }
          onApplicationSelectionChange={
            applicationScoped ? handleApplicationSelectionChange : undefined
          }
          entityFilter={entityFilter}
          loading={loading}
          onView={handleView}
          rowActions={
            relationType === "role-permissions" && permissions.update
              ? [
                  {
                    label: "Cambiar Permiso",
                    icon: Settings,
                    className: "catalog-action--settings",
                    isVisible: (record) => record.active === true,
                    disabled: loading || parentOptionsLoading || !readVerified,
                    onClick: (record) => {
                      if (
                        !record.id ||
                        !readRelationIdentifier(record, "permission_id") ||
                        !readRelationIdentifier(record, "resource_id") ||
                        !readRelationIdentifier(record, "application_id")
                      ) {
                        snackbar.error(
                          "No se pudo cambiar el código",
                          "No se pudo identificar la relación seleccionada.",
                        );
                        return;
                      }
                      setModal({ mode: "change-code", record });
                    },
                  },
                ]
              : relationType === "menu-elements" && permissions.update
                ? [{
                    label: "Cambiar orden",
                    icon: Settings,
                    className: "catalog-action--settings",
                    disabled: loading || !readVerified,
                    onClick: (record) => {
                      try {
                        const { nextOrder } = getRelationCreateContext(
                          records, "menu_item_id", "display_order",
                        );
                        if (!record.id || !readRelationIdentifier(record, "menu_item_id")) {
                          throw new Error("No se pudo identificar la relación seleccionada.");
                        }
                        setModal({ mode: "change-order", record, suggestedOrder: nextOrder });
                      } catch (error) {
                        snackbar.error("No se pudo cambiar el orden", error.message);
                      }
                    },
                  }]
                : []
          }
          onStatus={(record) => setStatusRecord(record)}
          canEdit={false}
          canStatus={canStatus}
          onRefresh={() => {
            if (!parentId) return;
            refresh().then((success) => {
              if (success)
                snackbar.info(
                  "Tabla actualizada",
                  "Las relaciones se cargaron correctamente.",
                );
            });
          }}
          onCreate={openCreate}
          canCreate={
            canCreate &&
            Boolean(parentId) &&
            (!requiresLoadedRelations || (readVerified && !loading))
          }
          createLabel={schema.label}
          createAction="associate"
        />
      ) : (
        <div className="empty-state" role="status">
          <strong>Sin acceso de consulta</strong>
        </div>
      )}

      {modal && modal.mode !== "change-code" && modal.mode !== "change-order" && (
        <RelationEditor
          isOpen
          mode={modal.mode}
          schema={schema}
          parentLabel={parentLabel}
          parentValue={
            selectedParent
              ? parentOptionLabel(selectedParent, relationType)
              : ""
          }
          fixedCreateValues={{
            applicationId: {
              value: applicationScopeId,
              label: selectedApplication
                ? getApplicationOptionLabel(selectedApplication)
                : "",
            },
          }}
          createDefaults={modal.createDefaults}
          disabledOptionIds={modal.disabledOptionIds}
          record={modal.record}
          options={editorOptions}
          saving={saving}
          onClose={closeModal}
          detailLoading={modal.loading}
          onSubmit={submitCreate}
        />
      )}

      {modal?.mode === "change-code" && (
        <SelectConfirmModal
          title="Cambiar Permiso"
          information={
            <div className="catalog-confirm-information">
              <div>Se cambiará el Código del Permiso</div>
              <div>
                <strong>Recurso:</strong> {modal.record.resource_name ?? "—"}
              </div>
              <div>
                <strong>Rol:</strong> {modal.record.role_name ?? "—"}
              </div>
            </div>
          }
          // warning="Se reemplazará la matriz de permisos del rol; los cambios simultáneos podrían sobrescribirse."
          label="Permiso"
          options={options.permissions ?? []}
          currentId={readRelationIdentifier(modal.record, "permission_id")}
          optionLabel={(option) =>
            formatOptionLabelParts(
              option,
              schema.fields.permissionId.createOptionLabelParts,
            ) || String(option.id)
          }
          saving={saving}
          onClose={closeModal}
          onSubmit={submitCodeChange}
        />
      )}

      {modal?.mode === "change-order" && (
        <NumberConfirmModal
          title="Cambiar orden"
          information={
            <div className="catalog-confirm-information">
              <div>Se cambiará el orden de visualización</div>
              <div><strong>Elemento:</strong> {modal.record.menu_item_name ?? "—"}</div>
              <div><strong>Menú:</strong> {modal.record.menu_name ?? "—"}</div>
            </div>
          }
          label="Orden de visualización"
          suggestion={modal.suggestedOrder}
          validate={(order) => {
            try {
              const { conflict } = getMenuOrderChange(records, modal.record, order);
              return {
                conflict,
                warning: conflict
                  ? `Se intercambiará el orden con ${conflict.menu_item_name ?? "—"}.`
                  : undefined,
              };
            } catch (error) {
              return { error: error.message };
            }
          }}
          saving={saving}
          onClose={closeModal}
          onSubmit={submitOrderChange}
        />
      )}

      {statusRecord && (
        <StatusConfirmModal
          isOpen
          record={statusRecord}
          label={schema.label}
          nameFields={schema.statusNameFields}
          saving={saving}
          onClose={() => setStatusRecord(null)}
          onConfirm={() => confirmStatus(statusRecord.active !== true)}
        />
      )}
    </div>
  );
}
