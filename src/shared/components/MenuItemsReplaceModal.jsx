import { useMemo, useState } from "react";
import ModalBackdrop from "./ModalBackdrop";
import ActionDialog from "./ActionDialog";

function itemId(item) {
  return item.menuItemId ?? item.menu_item_id ?? item.id;
}

function itemLabel(item) {
  return item.externalName ?? item.external_name ?? item.name ?? item.internalName ?? item.internal_name ?? item.id;
}

function initialValues(records) {
  const selectedItems = records
    .filter((record) => record.active !== false)
    .map((record) => ({
      id: itemId(record),
      order: record.displayOrder ?? record.display_order ?? 0,
    }))
    .filter((item) => item.id);

  return {
    selected: new Set(selectedItems.map((item) => item.id)),
    orders: Object.fromEntries(selectedItems.map((item) => [item.id, item.order])),
  };
}

export default function MenuItemsReplaceModal({
  isOpen,
  items,
  records,
  saving,
  onClose,
  onSubmit,
}) {
  const [values, setValues] = useState(() => initialValues(records));
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [pendingItems, setPendingItems] = useState(null);

  const choices = useMemo(() => {
    const currentIds = new Set(records.map(itemId));
    return items.filter((item) => item.active !== false || currentIds.has(item.id));
  }, [items, records]);

  if (!isOpen) return null;

  const toggleItem = (id) => {
    setValues((current) => {
      const selected = new Set(current.selected);
      if (selected.has(id)) {
        selected.delete(id);
      } else {
        selected.add(id);
      }
      const nextOrder = Math.max(-1, ...Object.values(current.orders).map(Number)) + 1;
      return {
        selected,
        orders: {
          ...current.orders,
          [id]: current.orders[id] ?? nextOrder,
        },
      };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitError("");

    const selectedEntries = [...values.selected].map((id) => ({
      menu_item_id: id,
      display_order: Number(values.orders[id]),
    }));
    const orders = selectedEntries.map((entry) => entry.display_order);
    if (selectedEntries.some((entry) => !Number.isInteger(entry.display_order) || entry.display_order < 0)) {
      setError("El orden debe ser un numero entero mayor o igual a cero.");
      return;
    }
    if (new Set(orders).size !== orders.length) {
      setError("Cada elemento debe tener un orden diferente.");
      return;
    }
    setPendingItems(selectedEntries);
  };

  const confirmSubmit = async () => {
    try {
      await onSubmit({ items: pendingItems });
    } catch (requestError) {
      setSubmitError(requestError.message);
    } finally {
      setPendingItems(null);
    }
  };

  if (pendingItems) {
    return (
      <ActionDialog
        title="Confirmar reemplazo"
        message="El PUT reemplazara el conjunto completo de elementos de este menu. ¿Desea continuar?"
        confirmLabel="Confirmar"
        disabled={saving}
        onCancel={() => setPendingItems(null)}
        onConfirm={confirmSubmit}
      />
    );
  }

  return (
    <ModalBackdrop>
      <section className="modal catalog-modal" role="dialog" aria-modal="true" aria-labelledby="menu-items-replace-title">
        <h2 id="menu-items-replace-title">Reemplazar elementos del menú</h2>
        <p className="catalog-warning">
          La selección define el conjunto final. Los elementos omitidos se retirarán de la configuración activa.
        </p>
        {submitError && <div className="catalog-error" role="alert">{submitError}</div>}
        <form className="catalog-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <span>Elementos y Orden</span>
            {choices.length === 0 ? (
              <p role="status">No hay elementos de menú disponibles.</p>
            ) : choices.map((item) => {
              const id = item.id;
              const checked = values.selected.has(id);
              return (
                <div className="form-group" key={id}>
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItem(id)}
                    />
                    {itemLabel(item)}
                  </label>
                  {checked && (
                    <input
                      type="number"
                      min="0"
                      step="1"
                      aria-label={`Orden de ${itemLabel(item)}`}
                      value={values.orders[id] ?? 0}
                      onChange={(event) => setValues((current) => ({
                        ...current,
                        orders: { ...current.orders, [id]: event.target.value },
                      }))}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {error && <div className="catalog-field-error" role="alert">{error}</div>}
          <div className="catalog-modal__actions">
            <button type="button" className="catalog-secondary" onClick={onClose} disabled={saving}>Cancelar</button>
            <button type="submit" className="catalog-primary" disabled={saving}>
              {saving ? "Guardando..." : "Reemplazar elementos"}
            </button>
          </div>
        </form>
      </section>
    </ModalBackdrop>
  );
}
