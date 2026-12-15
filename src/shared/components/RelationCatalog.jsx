import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CatalogTable from "./CatalogTable";
import RelationEditor from "./RelationEditor";
import StatusConfirmModal from "./StatusConfirmModal";
import MenuItemsReplaceModal from "./MenuItemsReplaceModal";
import { useSnackbar } from "./Snackbar";
import { RELATION_SCHEMAS } from "../../modules/relations/config/relationSchemas";
import { catalogServices } from "../../modules/administration/services/catalogServices";
import { useAuthStore } from "../../services/auth/authStore";
import { getCatalogPermissions } from "../utils/iamPermissions";
import {
  filterOptionsByApplication,
  getApplicationOptionLabel,
  getOptionApplicationId,
} from "../utils/filterOptionsByApplication";
import {
  normalizeRelationRecord,
  getAssociatedRelationIds,
  getRelationCreateContext,
  readRelationDetailQuery,
  readRelationIdentifier,
} from "../utils/normalizeRelationRecord";
import { formatInputLabel } from "../utils/formatInputLabel";

function parentOptionLabel(option, relationType) {
  if (relationType === "user-roles") {
    return option.email ?? option.external_name ?? option.externalName ??
      option.name ?? option.internal_name ?? option.id;
  }
  if (relationType === "menu-elements") {
    return option.external_name ?? option.nombre ?? option.externalName ??
      option.name ?? option.internal_name ?? option.id;
  }
  return option.external_name ?? option.externalName ?? option.name ??
    option.internal_name ?? option.id;
}

export default function RelationCatalog({
  relationType,
  parentLabel,
  parentOptions = [],
  parentOptionsLoading = false,
  loadParentOptions,
  service,
  options = {},
  enableReplace = false,
}) {
  const [parentId, setParentId] = useState("");
  const [selectedApplicationId, setSelectedApplicationId] = useState("");
  const [applicationParentOptionsState, setApplicationParentOptionsState] =
    useState({ applicationId: "", options: [], loading: false });
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [readVerified, setReadVerified] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(null);
  const [statusRecord, setStatusRecord] = useState(null);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [applicationOptions, setApplicationOptions] = useState(options.applications ?? []);
  const [applicationOptionsLoading, setApplicationOptionsLoading] = useState(false);
  const snackbar = useSnackbar();
  const snackbarRef = useRef(snackbar);
  snackbarRef.current = snackbar;
  const profile = useAuthStore((state) => state.user);
  const schema = RELATION_SCHEMAS[relationType];
  const requiresLoadedRelations = relationType === "menu-elements" || Boolean(schema.createAssociation);
  const requestSequence = useRef(0);
  const parentOptionsSequence = useRef(0);
  const viewRequestSequence = useRef(0);
  const applicationScoped = schema.applicationScoped === true;

  const permissions = relationType === "module-resources"
    ? getCatalogPermissions(profile, "modules")
    : relationType === "user-roles"
      ? getCatalogPermissions(profile, "users")
      : relationType === "menu-elements"
        ? getCatalogPermissions(profile, "navigation")
        : getCatalogPermissions(profile, "roles");
  const canRead = permissions.read || (relationType === "menu-elements" && readVerified);
  const canCreate = permissions.create;
  const canEdit = permissions.update;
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
    catalogServices.applications.getAll({ includeInactive: "true" })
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

    return () => { active = false; };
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
      return applicationParentOptionsState.applicationId === selectedApplicationId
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
    ) return;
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
      snackbar.error("No se pudieron cargar las relaciones", requestError.message);
      return false;
    } finally {
      if (requestSequence.current === requestId) setLoading(false);
    }
  }, [parentId, relationType, service, snackbar]);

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
      const detailQuery = readRelationDetailQuery(record, schema.detailQueryFields);
      const detail = await service.getDetails(parentId, relatedId, detailQuery);
      if (viewRequestSequence.current !== requestId) return;
      if (!detail || typeof detail !== "object" || Array.isArray(detail)) {
        throw new Error("La respuesta del detalle de la relación no es válida.");
      }
      setModal({
        mode: "view",
        record: normalizeRelationRecord(detail, relationType, { preserveId: true }),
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

  const activeIds = useMemo(
    () => records
      .filter((record) => record.active)
      .map((record) =>
        relationType === "role-menus"
          ? record.menuId ?? record.menu_id ?? record.menu?.id ?? record.id
          : relationType === "role-modules"
          ? record.moduleId ?? record.module_id ?? record.id
          : relationType === "module-resources"
            ? record.resourceId ?? record.resource_id ?? record.id
            : record.id,
      )
      .filter(Boolean),
    [records, relationType],
  );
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
  const replacementMenuItems = useMemo(() => {
    const parentApplicationId = getOptionApplicationId(selectedParent);
    const currentIds = new Set(records.map((record) => record.menuItemId ?? record.menu_item_id ?? record.id));
    return (options.menuItems ?? []).filter((item) => {
      if (
        parentApplicationId &&
        String(getOptionApplicationId(item) ?? "") !==
          String(parentApplicationId)
      ) return false;
      if (currentIds.has(item.id)) return true;
      if (item.active === false) return false;
      return true;
    });
  }, [options.menuItems, parentId, parentOptions, records, selectedParent]);
  const editorOptions = useMemo(() => {
    const parentApplicationId =
      getOptionApplicationId(selectedParent) ?? selectedApplicationId;
    const applicationOptionKeys = {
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
        (option) => option.active !== false ||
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
    if (relationType === "role-modules") payload = { moduleId: values.moduleId };
    if (relationType === "module-resources") payload = { resourceId: values.resourceId };
    if (relationType === "user-roles") payload = { roleId: values.roleId };
    if (relationType === "menu-elements") payload = {
      menu_item_id: values.menu_item_id,
      ...(values.display_order !== "" ? { display_order: values.display_order } : {}),
    };
    setSaving(true);
    try {
      await service.create(parentId, payload);
      await refresh();
      snackbar.success("Relación creada", "La asociación se creó correctamente.");
      setModal(null);
    } finally {
      setSaving(false);
    }
  };

  const submitEdit = async (values) => {
    setSaving(true);
    try {
      if (relationType === "role-permissions") {
        const current = records
          .filter((record) => record.active)
          .map((record) => ({
            resourceId: record.resourceId ?? record.resource_id ?? record.resource?.id,
            permissionId: record.permissionId ?? record.permission_id ?? record.permission?.id,
            applicationId: record.applicationId ?? record.application_id ?? record.application?.id,
          }))
          .filter((item) => item.resourceId && item.permissionId && item.applicationId);
        const oldResourceId = modal.record.resourceId ?? modal.record.resource_id ?? modal.record.resource?.id;
        const next = current
          .filter((item) => item.resourceId !== oldResourceId)
          .concat([values])
          .filter((item, index, all) =>
            all.findIndex((candidate) => candidate.resourceId === item.resourceId) === index,
          );
        await service.update(parentId, { permissions: next });
      } else if (relationType === "menu-elements") {
        await service.update(parentId, modal.record.menuItemId ?? modal.record.menu_item_id ?? modal.record.id, {
          display_order: values.display_order,
          ...(values.description !== undefined ? { description: values.description } : {}),
        });
      } else if (relationType === "user-roles") {
        await service.update(parentId, { roleIds: values.roleIds });
      } else if (relationType === "role-menus") {
        if (!window.confirm("El PUT reemplazara todos los menus asociados al rol. ¿Desea continuar?")) {
          return;
        }
        await service.update(parentId, { menuIds: values.menuIds });
      } else {
        const field = schema.editFields[0];
        await service.update(parentId, { [field]: values[field] });
      }
      await refresh();
      snackbar.success("Relación actualizada", "La asociación se actualizó correctamente.");
      setModal(null);
    } finally {
      setSaving(false);
    }
  };

  const submitReplacement = async (payload) => {
    setSaving(true);
    try {
      await service.replace(parentId, payload);
      await refresh();
      snackbar.success("Elementos reemplazados", "La lista de elementos del menú se actualizó correctamente.");
      setReplaceOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const confirmStatus = async (active) => {
    setSaving(true);
    try {
      const relationId = relationType === "role-modules"
        ? statusRecord.moduleId ?? statusRecord.module_id ?? statusRecord.id
        : relationType === "module-resources"
          ? statusRecord.resourceId ?? statusRecord.resource_id ?? statusRecord.id
          : relationType === "role-permissions"
            ? statusRecord.resourceId ?? statusRecord.resource_id ?? statusRecord.id
            : relationType === "role-menus"
              ? statusRecord.menuId ?? statusRecord.menu_id ?? statusRecord.menu?.id ?? statusRecord.id
              : statusRecord.id;
      await service.updateStatus(parentId, relationId, active);
      await refresh();
      snackbar.success(
        active ? "Relación reactivada" : "Relación desactivada",
        active ? "La asociación quedó activa." : "La asociación quedó inactiva.",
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
          disabledOptionIds: { [field]: getAssociatedRelationIds(records, identifier) },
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
            applicationScoped
              ? handleApplicationSelectionChange
              : undefined
          }
          entityFilter={entityFilter}
          loading={loading}
          onView={handleView}
          onEdit={(record) => setModal({ mode: "edit", record })}
          onStatus={(record) => setStatusRecord(record)}
          canEdit={canEdit}
          canStatus={canStatus}
          onRefresh={() => {
            if (!parentId) return;
            refresh().then((success) => {
              if (success) snackbar.info("Tabla actualizada", "Las relaciones se cargaron correctamente.");
            });
          }}
          onCreate={openCreate}
          canCreate={canCreate && Boolean(parentId) &&
            (!requiresLoadedRelations || (readVerified && !loading))}
          createLabel={schema.label}
          createAction="associate"
          onReplace={() => setReplaceOpen(true)}
          canReplace={enableReplace && canEdit && Boolean(parentId)}
          replaceLabel="Reemplazar elementos del menú"
        />
      ) : (
        <div className="empty-state" role="status">
          <strong>Sin acceso de consulta</strong>
        </div>
      )}

      {modal && (
        <RelationEditor
          isOpen
          mode={modal.mode}
          schema={schema}
          parentLabel={parentLabel}
          parentValue={selectedParent ? parentOptionLabel(selectedParent, relationType) : ""}
          fixedCreateValues={{
            applicationId: {
              value: applicationScopeId,
              label: selectedApplication ? getApplicationOptionLabel(selectedApplication) : "",
            },
          }}
          createDefaults={modal.createDefaults}
          disabledOptionIds={modal.disabledOptionIds}
          record={modal.record}
          options={editorOptions}
          selectedIds={activeIds}
          saving={saving}
          onClose={closeModal}
          detailLoading={modal.loading}
          onSubmit={modal.mode === "create" ? submitCreate : submitEdit}
        />
      )}

      {statusRecord && (
        <StatusConfirmModal
          isOpen
          record={statusRecord}
          label={schema.label}
          saving={saving}
          onClose={() => setStatusRecord(null)}
          onConfirm={() => confirmStatus(statusRecord.active !== true)}
        />
      )}
      {replaceOpen && relationType === "menu-elements" && (
        <MenuItemsReplaceModal
          isOpen
          items={replacementMenuItems}
          records={records}
          saving={saving}
          onClose={() => setReplaceOpen(false)}
          onSubmit={submitReplacement}
        />
      )}
    </div>
  );
}
