import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CatalogTable from "./CatalogTable";
import RelationEditor from "./RelationEditor";
import StatusConfirmModal from "./StatusConfirmModal";
import MenuItemsReplaceModal from "./MenuItemsReplaceModal";
import { useSnackbar } from "./Snackbar";
import { RELATION_SCHEMAS } from "../../modules/relations/config/relationSchemas";
import { useAuthStore } from "../../services/auth/authStore";
import { getCatalogPermissions } from "../utils/iamPermissions";

function relationId(record, relationType) {
  if (relationType === "role-permissions") return record.resourceId ?? record.resource_id ?? record.resource?.id;
  if (relationType === "role-menus") return record.menuId ?? record.menu_id ?? record.menu?.id;
  if (relationType === "role-modules") return record.moduleId ?? record.module_id ?? record.module?.id;
  if (relationType === "user-roles") return record.roleId ?? record.role_id ?? record.role?.id;
  if (relationType === "menu-elements") return record.menuItemId ?? record.menu_item_id ?? record.menuItem?.id;
  return record.resourceId ?? record.resource_id ?? record.resource?.id;
}

function normalizeRelation(record, relationType) {
  const id = relationId(record, relationType);
  const display = record.menu ?? record.module ?? record.resource ?? record.permission ?? {};
  const role = record.role ?? {};
  const menuItem = record.menuItem ?? {};
  return {
    ...record,
    id: id ?? record.id,
    active: record.active !== false,
    external_name: record.external_name ?? record.externalName ?? record.external_name_item ??
      display.external_name ?? display.name ??
      display.externalName ?? role.external_name ?? role.externalName ?? menuItem.external_name ?? menuItem.externalName,
    internal_name: record.internal_name ?? record.internalName ?? record.internal_name_item ??
      display.internal_name ?? display.internalName ??
      role.internal_name ?? role.internalName ?? menuItem.internal_name ?? menuItem.internalName,
    ...(relationType === "menu-elements"
      ? { displayOrder: record.displayOrder ?? record.display_order }
      : {}),
  };
}

function parentOptionLabel(option, relationType) {
  if (relationType === "user-roles") {
    return option.email ?? option.external_name ?? option.externalName ??
      option.name ?? option.internal_name ?? option.id;
  }
  return option.external_name ?? option.externalName ?? option.name ??
    option.internal_name ?? option.id;
}

export default function RelationCatalog({
  relationType,
  parentLabel,
  parentOptions,
  parentOptionsLoading = false,
  service,
  options = {},
  enableReplace = false,
}) {
  const [parentId, setParentId] = useState("");
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [readVerified, setReadVerified] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modal, setModal] = useState(null);
  const [statusRecord, setStatusRecord] = useState(null);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const snackbar = useSnackbar();
  const profile = useAuthStore((state) => state.user);
  const schema = RELATION_SCHEMAS[relationType];
  const requestSequence = useRef(0);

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
      setRecords(Array.isArray(data) ? data.map((record) => normalizeRelation(record, relationType)) : []);
      if (relationType === "menu-elements") setReadVerified(true);
      return true;
    } catch (requestError) {
      if (requestSequence.current !== requestId) return false;
      if (relationType === "menu-elements") setReadVerified(false);
      snackbar.error("No se pudieron cargar las relaciones", requestError.message);
      return false;
    } finally {
      if (requestSequence.current === requestId) setLoading(false);
    }
  }, [parentId, relationType, service, snackbar]);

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
    () => records.filter((record) => record.active).map((record) => record.id).filter(Boolean),
    [records],
  );
  const menuItemIds = useMemo(
    () => new Set(records.filter((record) => record.active).map((record) => record.menuItemId ?? record.menu_item_id ?? record.id)),
    [records],
  );
  const replacementMenuItems = useMemo(() => {
    const selectedParent = parentOptions.find((option) => option.id === parentId);
    const parentApplicationId = selectedParent?.applicationId ?? selectedParent?.application_id;
    const currentIds = new Set(records.map((record) => record.menuItemId ?? record.menu_item_id ?? record.id));
    return (options.menuItems ?? []).filter((item) => {
      if (currentIds.has(item.id)) return true;
      if (item.active === false) return false;
      if (!parentApplicationId) return true;
      const itemApplicationId = item.applicationId ?? item.application_id;
      return !itemApplicationId || itemApplicationId === parentApplicationId;
    });
  }, [options.menuItems, parentId, parentOptions, records]);
  const editorOptions = useMemo(() => {
    if (modal?.mode !== "create" || !["role-menus", "menu-elements"].includes(relationType)) {
      return options;
    }
    const optionKey = relationType === "role-menus" ? "menus" : "menuItems";
    const associatedIds = relationType === "role-menus" ? new Set(activeIds) : menuItemIds;
    const selectedParent = parentOptions.find((option) => option.id === parentId);
    const parentApplicationId = selectedParent?.applicationId ?? selectedParent?.application_id;
    return {
      ...options,
      [optionKey]: (options[optionKey] ?? []).filter((option) => {
        if (associatedIds.has(option.id) || option.active === false) return false;
        if (relationType !== "menu-elements" || !parentApplicationId) return true;
        const optionApplicationId = option.applicationId ?? option.application_id;
        return !optionApplicationId || optionApplicationId === parentApplicationId;
      }),
    };
  }, [activeIds, menuItemIds, modal?.mode, options, parentId, parentOptions, relationType]);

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
      snackbar.success("Relacion creada", "La asociacion se creo correctamente.");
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
      snackbar.success("Relacion actualizada", "La asociacion se actualizo correctamente.");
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
      await service.updateStatus(parentId, statusRecord.id, active);
      await refresh();
      snackbar.success(
        active ? "Relacion reactivada" : "Relacion desactivada",
        active ? "La asociacion quedo activa." : "La asociacion quedo inactiva.",
      );
      setStatusRecord(null);
    } catch (requestError) {
      snackbar.error("No se pudo cambiar el estado", requestError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="catalog-page">
      <div className="catalog-toolbar">
        <label className="catalog-toolbar__control catalog-toolbar__search">
          <span>{parentLabel}</span>
          <select
            className="catalog-toolbar__field"
            value={parentId}
            onChange={(event) => setParentId(event.target.value)}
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

      {parentId && canRead ? (
        <CatalogTable
          data={records}
          catalogType={relationType}
          loading={loading}
          onView={(record) => setModal({ mode: "view", record })}
          onEdit={(record) => setModal({ mode: "edit", record })}
          onStatus={(record) => setStatusRecord(record)}
          canEdit={canEdit}
          canStatus={canStatus}
          onRefresh={() => refresh().then((success) => {
            if (success) snackbar.info("Tabla actualizada", "Las relaciones se cargaron correctamente.");
          })}
          onCreate={() => setModal({ mode: "create", record: null })}
          canCreate={canCreate}
          createLabel={schema.label}
          onReplace={() => setReplaceOpen(true)}
          canReplace={enableReplace && canEdit}
          replaceLabel="Reemplazar elementos del menú"
        />
      ) : (
        <div className="empty-state" role="status">
          <strong>{parentId ? "Sin acceso de consulta" : "Seleccione una entidad"}</strong>
        </div>
      )}

      {modal && (
        <RelationEditor
          isOpen
          mode={modal.mode}
          schema={schema}
          record={modal.record}
          options={editorOptions}
          selectedIds={activeIds}
          saving={saving}
          onClose={() => setModal(null)}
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
