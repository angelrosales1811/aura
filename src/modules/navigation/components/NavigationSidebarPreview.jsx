import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Copy, Search } from "lucide-react";
import IconRenderer from "../../../shared/components/IconRenderer";
import { getSingleMenuItem } from "../../../shared/utils/getSingleMenuItem";

function matchesSearch(values, search) {
  return values.some((value) =>
    String(value ?? "")
      .toLocaleLowerCase()
      .includes(search),
  );
}

function markMatch(value, search) {
  if (!search) return value;
  const text = String(value ?? "");
  const index = text.toLocaleLowerCase().indexOf(search);
  if (index < 0) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + search.length)}</mark>
      {text.slice(index + search.length)}
    </>
  );
}

function CopyValue({ label, value, onCopy }) {
  if (value === undefined || value === null || value === "")
    return "No disponible";
  return (
    <span className="navigation-preview__copy-value">
      <code>{String(value)}</code>
      <button
        type="button"
        onClick={() => onCopy(label, value)}
        aria-label={`Copiar ${label}`}
        title={`Copiar ${label}`}
      >
        <Copy size={14} aria-hidden="true" />
      </button>
    </span>
  );
}

function DetailPanel({ menu, item, onCopy }) {
  if (!menu) {
    return (
      <section className="navigation-preview__details" aria-label="Detalles">
        <p>Selecciona un menú o elemento para ver sus detalles.</p>
      </section>
    );
  }

  const singleItem = getSingleMenuItem(menu);
  const details = item
    ? [
        ["Nombre", item.name],
        ["UUID", item.id],
        ["Icono", item.icon],
        ["Ruta", item.route],
        ["Menú asociado", menu.name],
        ["UUID del menú", menu.id],
        ["Aplicación", menu.applicationId],
      ]
    : [
        ["Nombre", menu.name],
        ["UUID", menu.id],
        ["Icono", menu.icon],
        ["applicationId", menu.applicationId],
        ["Elementos", menu.items.length],
        ...(singleItem ? [["Ruta", singleItem.route]] : []),
      ];

  return (
    <section
      className="navigation-preview__details"
      aria-label={`Detalles de ${item?.name ?? menu.name ?? "navegación"}`}
    >
      <header>
        <span>{item ? "Elemento seleccionado" : "Menú seleccionado"}</span>
        <h3>{item?.name ?? menu.name ?? "Sin nombre"}</h3>
      </header>
      <dl>
        {details.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              {value !== undefined && value !== null && value !== "" ? (
                <CopyValue label={label} value={value} onCopy={onCopy} />
              ) : (
                String(value ?? "No disponible")
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function NavigationSidebarPreview({
  simulation,
  onCopy,
  highlightedEntityKey = "",
  compact = false,
}) {
  const [query, setQuery] = useState("");
  const [selectedMenuKey, setSelectedMenuKey] = useState("");
  const [selectedItemKey, setSelectedItemKey] = useState("");
  const [expandedMenuKeys, setExpandedMenuKeys] = useState(() => new Set());
  const search = query.trim().toLocaleLowerCase();
  const menus = simulation?.menus ?? [];
  const visibleMenus = useMemo(
    () =>
      menus
        .map((menu) => {
          const menuMatches = matchesSearch(
            [menu.name, menu.id, menu.applicationId, menu.icon],
            search,
          );
          const items = menu.items.filter(
            (item) =>
              menuMatches ||
              matchesSearch(
                [item.name, item.id, item.route, item.icon],
                search,
              ),
          );
          return { ...menu, visibleItems: items, matches: menuMatches };
        })
        .filter((menu) => menu.matches || menu.visibleItems.length > 0),
    [menus, search],
  );
  const activeMenuKey = menus.some((menu) => menu.visualKey === selectedMenuKey)
    ? selectedMenuKey
    : (menus[0]?.visualKey ?? "");
  const selectedMenu = menus.find((menu) => menu.visualKey === activeMenuKey);
  const selectedItem = selectedMenu?.items.find(
    (item) => item.visualKey === selectedItemKey,
  );
  const menuKeys = menus
    .filter((menu) => !getSingleMenuItem(menu))
    .map((menu) => menu.visualKey);

  useEffect(() => {
    if (!menus.length) {
      setSelectedMenuKey("");
      setSelectedItemKey("");
      setExpandedMenuKeys(new Set());
      return;
    }
    if (!menus.some((menu) => menu.visualKey === selectedMenuKey)) {
      setSelectedMenuKey(menus[0].visualKey);
      setSelectedItemKey("");
      setExpandedMenuKeys((current) =>
        current.size ? current : new Set([menus[0].visualKey]),
      );
    }
    setExpandedMenuKeys((current) => {
      const currentVisible = [...current].filter((key) =>
        menus.some((menu) => menu.visualKey === key),
      );
      return new Set(currentVisible);
    });
  }, [menus, selectedMenuKey]);

  const selectMenu = (menu) => {
    setSelectedMenuKey(menu.visualKey);
    setSelectedItemKey("");
  };
  const selectItem = (menu, item) => {
    setSelectedMenuKey(menu.visualKey);
    setSelectedItemKey(item.visualKey);
  };
  const toggleMenu = (menuKey) => {
    setExpandedMenuKeys((current) => {
      const next = new Set(current);
      if (next.has(menuKey)) next.delete(menuKey);
      else next.add(menuKey);
      return next;
    });
  };
  const expandAll = () => setExpandedMenuKeys(new Set(menuKeys));
  const collapseAll = () => setExpandedMenuKeys(new Set());

  if (!simulation) {
    return (
      <div className="navigation-preview__empty" role="status">
        Ejecuta una simulación para visualizar sus menús.
      </div>
    );
  }

  if (!menus.length) {
    return (
      <div className="navigation-preview__empty" role="status">
        Esta simulación no devolvió menús.
      </div>
    );
  }

  return (
    <div
      className={`navigation-preview${compact ? " navigation-preview--compact" : ""}`}
    >
      <section
        className="navigation-preview__menu-panel"
        aria-label="Menús simulados"
      >
        <header className="navigation-preview__panel-header">
          <div>
            <h3>Menús simulados</h3>
            <span>{menus.length} menú(s)</span>
          </div>
          <div className="navigation-preview__expand-controls">
            <button type="button" onClick={expandAll} title="Expandir todos">
              Expandir
            </button>
            <button type="button" onClick={collapseAll} title="Contraer todos">
              Contraer
            </button>
          </div>
        </header>
        <label className="navigation-preview__search">
          <Search size={15} aria-hidden="true" />
          <span className="sr-only">Buscar menú, elemento o ruta</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar menú, elemento o ruta"
          />
        </label>
        {!visibleMenus.length ? (
          <p className="navigation-preview__empty">
            No hay coincidencias para esta búsqueda.
          </p>
        ) : (
          <ul className="navigation-preview__menu-list">
            {visibleMenus.map((menu) => {
              const isSelected = menu.visualKey === activeMenuKey;
              const isExpanded = expandedMenuKeys.has(menu.visualKey);
              const singleItem = getSingleMenuItem(menu);
              const highlighted =
                menu.entityKey === highlightedEntityKey ||
                (singleItem && singleItem.entityKey === highlightedEntityKey);
              return (
                <li
                  key={menu.visualKey}
                  className={[
                    "navigation-preview__menu",
                    isSelected ? "is-selected" : "",
                    highlighted ? "is-difference-highlight" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <div className="navigation-preview__menu-heading">
                    {!singleItem && (
                      <button
                        type="button"
                        className="navigation-preview__toggle"
                        onClick={() => toggleMenu(menu.visualKey)}
                        aria-label={`${isExpanded ? "Contraer" : "Expandir"} ${menu.name ?? "menú"}`}
                        aria-expanded={isExpanded}
                      >
                        {isExpanded ? (
                          <ChevronDown size={15} aria-hidden="true" />
                        ) : (
                          <ChevronRight size={15} aria-hidden="true" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      className="navigation-preview__menu-select"
                      onClick={() => selectMenu(menu)}
                      aria-pressed={isSelected}
                    >
                      <IconRenderer name={menu.icon} size={17} />
                      <span>
                        {markMatch(menu.name ?? "Menú sin nombre", search)}
                      </span>
                      {!singleItem && <small>{menu.items.length}</small>}
                    </button>
                  </div>
                  {!singleItem && isExpanded && (
                    <ul className="navigation-preview__nested-items">
                      {menu.visibleItems.map((item) => (
                        <li key={item.visualKey}>
                          <button
                            type="button"
                            className={
                              item.visualKey === selectedItemKey
                                ? "is-selected"
                                : ""
                            }
                            onClick={() => selectItem(menu, item)}
                            aria-pressed={item.visualKey === selectedItemKey}
                          >
                            <IconRenderer name={item.icon} size={15} />
                            <span>
                              {markMatch(
                                item.name ?? "Elemento sin nombre",
                                search,
                              )}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section
        className="navigation-preview__items-panel"
        aria-label="Elementos del menú seleccionado"
      >
        {selectedMenu ? (
          <>
            <header className="navigation-preview__panel-header">
              <div>
                <h3>{selectedMenu.name ?? "Menú sin nombre"}</h3>
                <span>{selectedMenu.items.length} elemento(s)</span>
              </div>
              <IconRenderer name={selectedMenu.icon} size={19} />
            </header>
            {!selectedMenu.items.length ? (
              <p className="navigation-preview__empty">
                Este menú no contiene elementos.
              </p>
            ) : (
              <ul className="navigation-preview__item-list">
                {selectedMenu.items.map((item) => {
                  const isSelected = item.visualKey === selectedItemKey;
                  const highlighted = item.entityKey === highlightedEntityKey;
                  return (
                    <li
                      key={item.visualKey}
                      className={[
                        isSelected ? "is-selected" : "",
                        highlighted ? "is-difference-highlight" : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <button
                        type="button"
                        onClick={() => selectItem(selectedMenu, item)}
                        aria-pressed={isSelected}
                      >
                        <IconRenderer name={item.icon} size={17} />
                        <span className="navigation-preview__item-content">
                          <strong>
                            {markMatch(
                              item.name ?? "Elemento sin nombre",
                              search,
                            )}
                          </strong>
                          <code>
                            {markMatch(item.route || "Sin ruta", search)}
                          </code>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        ) : (
          <p className="navigation-preview__empty">
            Selecciona un menú para ver sus elementos.
          </p>
        )}
      </section>

      <DetailPanel menu={selectedMenu} item={selectedItem} onCopy={onCopy} />
    </div>
  );
}
