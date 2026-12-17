import {
  ChevronDown,
  ChevronRight,
  KeyRound,
  Layers3,
  Network,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  filterAccessTree,
  flattenAccessTree,
  formatPermission,
} from "../utils/accessTreeModel";

const NODE_ICONS = {
  user: UserRound,
  application: Layers3,
  role: ShieldCheck,
  module: Layers3,
  resource: Network,
  permission: KeyRound,
  group: Layers3,
};

function nodeSubtitle(node) {
  if (node.type === "user")
    return String(node.entity.email ?? node.entity.id ?? "");
  if (node.type === "application")
    return String(node.entity.code ?? node.entity.internalName ?? "");
  if (node.type === "role") return String(node.entity.internalName ?? "");
  if (node.type === "module") return `${node.children.length} recurso(s)`;
  if (node.type === "resource") return `${node.children.length} permiso(s)`;
  if (node.type === "permission") return String(node.entity.internalName ?? "");
  if (node.type === "group") {
    if (!node.children.length) {
      return node.groupType === "roles"
        ? "Sin roles asignados"
        : "Sin módulos de acceso";
    }
    return `${node.children.length} elemento(s)`;
  }
  return "";
}

function displayLabel(node) {
  return node.type === "permission"
    ? formatPermission(node.entity)
    : node.label;
}

function matchingField(node, query) {
  const search = String(query ?? "")
    .trim()
    .toLocaleLowerCase();
  if (!search) return "";
  const label = displayLabel(node).toLocaleLowerCase();
  const subtitle = nodeSubtitle(node).toLocaleLowerCase();
  return (
    [
      node.entity?.id,
      node.entity?.code,
      node.entity?.internalName,
      node.entity?.externalName,
    ].find((value) => {
      const text = String(value ?? "");
      const normalized = text.toLocaleLowerCase();
      return (
        normalized.includes(search) &&
        normalized !== label &&
        normalized !== subtitle
      );
    }) ?? ""
  );
}

function markMatch(label, query) {
  const search = String(query ?? "").trim();
  if (!search) return label;
  const index = String(label)
    .toLocaleLowerCase()
    .indexOf(search.toLocaleLowerCase());
  if (index < 0) return label;
  return (
    <>
      {label.slice(0, index)}
      <mark>{label.slice(index, index + search.length)}</mark>
      {label.slice(index + search.length)}
    </>
  );
}

function AccessTreeNode({
  node,
  expanded,
  onToggle,
  onSelect,
  selectedNodeId,
  query,
  renderIcon,
  getNodeLabel,
  getNodeSubtitle,
}) {
  const hasChildren = node.children.length > 0;
  const isExpanded = expanded.has(node.id);
  const Icon = NODE_ICONS[node.type] ?? Network;
  const selected = node.id === selectedNodeId;
  const matchedField = matchingField(node, query);
  const label = getNodeLabel(node);
  const subtitle = getNodeSubtitle(node);

  const handleKeyDown = (event) => {
    const tree = event.currentTarget.closest('[role="tree"]');
    const buttons = [...tree.querySelectorAll(".access-view-tree__select")];
    const index = buttons.indexOf(event.currentTarget);
    const focusAt = (nextIndex) =>
      buttons[Math.max(0, Math.min(buttons.length - 1, nextIndex))]?.focus();
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      focusAt(index + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      focusAt(event.key === "Home" ? 0 : buttons.length - 1);
    } else if (event.key === "ArrowRight" && hasChildren) {
      event.preventDefault();
      if (!isExpanded) {
        onToggle(node.id);
        const currentButton = event.currentTarget;
        window.requestAnimationFrame(() => {
          const nextButtons = [
            ...tree.querySelectorAll(".access-view-tree__select"),
          ];
          const nextIndex = nextButtons.indexOf(currentButton);
          nextButtons[nextIndex + 1]?.focus();
        });
      } else {
        focusAt(index + 1);
      }
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (hasChildren && isExpanded) onToggle(node.id);
      else {
        const parent = event.currentTarget
          .closest('[role="group"]')
          ?.parentElement?.querySelector(
            ":scope > .access-view-tree__row .access-view-tree__select",
          );
        parent?.focus();
      }
    }
  };

  return (
    <li
      className={`access-view-tree__item access-view-tree__item--${node.type}`}
      role="treeitem"
      aria-expanded={hasChildren ? isExpanded : undefined}
      aria-selected={selected}
    >
      <div className={`access-view-tree__row${selected ? " is-selected" : ""}`}>
        {hasChildren ? (
          <button
            type="button"
            className="access-view-tree__toggle"
            onClick={() => onToggle(node.id)}
            aria-label={`${isExpanded ? "Contraer" : "Expandir"} ${node.label}`}
            aria-expanded={isExpanded}
          >
            {isExpanded ? (
              <ChevronDown size={15} />
            ) : (
              <ChevronRight size={15} />
            )}
          </button>
        ) : (
          <span
            className="access-view-tree__toggle access-view-tree__toggle--leaf"
            aria-hidden="true"
          >
            <span>◇</span>
          </span>
        )}
        <button
          type="button"
          className="access-view-tree__select"
          onClick={() => onSelect(node)}
          onKeyDown={handleKeyDown}
          title={node.label}
          aria-current={selected ? "true" : undefined}
        >
          {renderIcon ? (
            renderIcon(node)
          ) : (
            <Icon size={15} aria-hidden="true" />
          )}
          <span className="access-view-tree__label">
            {markMatch(label, query)}
          </span>
          {subtitle && (
            <span className="access-view-tree__subtitle">
              {markMatch(subtitle, query)}
            </span>
          )}
          {matchedField && (
            <span className="access-view-tree__matched-field">
              {markMatch(matchedField, query)}
            </span>
          )}
          {node.type === "resource" && node.children.length > 0 && (
            <span className="access-view-tree__badge">
              {node.children.length}
            </span>
          )}
        </button>
      </div>
      {hasChildren && isExpanded && (
        <ul className="access-view-tree__children" role="group">
          {node.children.map((child) => (
            <AccessTreeNode
              key={child.id}
              node={child}
              expanded={expanded}
              onToggle={onToggle}
              onSelect={onSelect}
              selectedNodeId={selectedNodeId}
              query={query}
              renderIcon={renderIcon}
              getNodeLabel={getNodeLabel}
              getNodeSubtitle={getNodeSubtitle}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function AccessTreeView({
  root,
  query,
  typeFilter,
  selectedNodeId,
  onSelect,
  predicate,
  renderIcon,
  getNodeLabel = displayLabel,
  getNodeSubtitle = nodeSubtitle,
  treeLabel = "Jerarquía de accesos",
}) {
  const filtered = useMemo(
    () => filterAccessTree(root, { query, type: typeFilter, predicate }),
    [root, query, typeFilter, predicate],
  );
  const [collapsed, setCollapsed] = useState(() => new Set());
  const visibleExpandableIds = useMemo(() => {
    const ids = [];
    const depths = new Map();
    const visit = (node, depth = 0) => {
      if (node.children.length) {
        ids.push(node.id);
        depths.set(node.id, depth);
      }
      node.children.forEach((child) => visit(child, depth + 1));
    };
    if (filtered) visit(filtered);
    return { ids, depths };
  }, [filtered]);
  const expanded = useMemo(
    () => new Set(visibleExpandableIds.ids.filter((id) => !collapsed.has(id))),
    [visibleExpandableIds, collapsed],
  );

  if (!filtered) {
    return (
      <div className="access-view__empty" role="status">
        No hay elementos que coincidan con los filtros.
      </div>
    );
  }

  return (
    <div className="access-view-tree" aria-label="Árbol jerárquico">
      <div className="access-view-tree__controls">
        <button
          type="button"
          onClick={() => setCollapsed(new Set())}
          disabled={!visibleExpandableIds.ids.length}
        >
          Expandir todo
        </button>
        <button
          type="button"
          onClick={() => setCollapsed(new Set(visibleExpandableIds.ids))}
          disabled={!visibleExpandableIds.ids.length}
        >
          Contraer todo
        </button>
        <button
          type="button"
          onClick={() =>
            setCollapsed((current) => {
              const collapsedDepths = [...current]
                .map((id) => visibleExpandableIds.depths.get(id))
                .filter((depth) => depth !== undefined)
                .sort((left, right) => left - right);
              if (!collapsedDepths.length) return current;
              const next = new Set(current);
              visibleExpandableIds.ids.forEach((id) => {
                if (visibleExpandableIds.depths.get(id) === collapsedDepths[0])
                  next.delete(id);
              });
              return next;
            })
          }
          disabled={!visibleExpandableIds.ids.some((id) => collapsed.has(id))}
        >
          Expandir un nivel
        </button>
      </div>
      <ul className="access-view-tree__root" role="tree" aria-label={treeLabel}>
        <AccessTreeNode
          node={filtered}
          expanded={expanded}
          onToggle={(id) =>
            setCollapsed((current) => {
              const next = new Set(current);
              if (next.has(id)) next.delete(id);
              else next.add(id);
              return next;
            })
          }
          onSelect={onSelect}
          selectedNodeId={selectedNodeId}
          query={query}
          renderIcon={renderIcon}
          getNodeLabel={getNodeLabel}
          getNodeSubtitle={getNodeSubtitle}
        />
      </ul>
    </div>
  );
}

function flattenVisibleGraph(root, query, typeFilter, predicate, limit) {
  const filtered = filterAccessTree(root, {
    query,
    type: typeFilter,
    predicate,
  });
  if (!filtered) return null;

  const totalNodes = flattenAccessTree(filtered).length;
  const allowedIds = new Set();
  const queue = [filtered];
  for (
    let cursor = 0;
    cursor < queue.length && allowedIds.size < limit;
    cursor += 1
  ) {
    const node = queue[cursor];
    allowedIds.add(node.id);
    node.children.forEach((child) => queue.push(child));
  }
  const prune = (node) => ({
    ...node,
    children: node.children
      .filter((child) => allowedIds.has(child.id))
      .map(prune),
  });
  const visibleRoot = prune(filtered);
  const nodes = [];
  const edges = [];
  let nextLeafY = 0;
  const visit = (node, parent = null, depth = 0) => {
    const childPositions = node.children.map((child) =>
      visit(child, node, depth + 1),
    );
    const y = childPositions.length
      ? childPositions.reduce((sum, position) => sum + position, 0) /
        childPositions.length
      : nextLeafY++;
    nodes.push({
      node,
      x: 24 + depth * 270,
      y: 30 + y * 112,
      depth,
    });
    if (parent) edges.push({ from: parent.id, to: node.id });
    return y;
  };
  visit(visibleRoot);

  const visibleNodes = nodes.sort(
    (left, right) => left.depth - right.depth || left.y - right.y,
  );
  const visibleIds = new Set(visibleNodes.map(({ node }) => node.id));
  const visibleEdges = edges.filter(
    (edge) => visibleIds.has(edge.from) && visibleIds.has(edge.to),
  );
  const positionedById = new Map(
    visibleNodes.map((item) => [item.node.id, item]),
  );
  const width = Math.max(270, ...visibleNodes.map((item) => item.x + 242));
  const height = Math.max(140, ...visibleNodes.map((item) => item.y + 92));
  return {
    nodes: visibleNodes,
    edges: visibleEdges,
    positionedById,
    width,
    height,
    totalNodes,
  };
}

function relatedNodeIds(root, selectedId) {
  if (!selectedId) return new Set();
  const related = new Set();
  const visit = (node, ancestors = []) => {
    if (node.id === selectedId) {
      ancestors.forEach((ancestor) => related.add(ancestor));
      const addDescendants = (descendant) => {
        related.add(descendant.id);
        descendant.children.forEach(addDescendants);
      };
      addDescendants(node);
      return true;
    }
    let found = false;
    for (const child of node.children) {
      if (visit(child, [...ancestors, node.id])) found = true;
    }
    return found;
  };
  visit(root);
  return related;
}

export function AccessMapView({
  root,
  query,
  typeFilter,
  selectedNodeId,
  onSelect,
  predicate,
  renderIcon,
  getNodeLabel = displayLabel,
  getNodeSubtitle = nodeSubtitle,
  mapLabel = "Mapa de accesos RBAC",
  relationshipLabel = "Relaciones verificadas entre usuario, aplicaciones, roles y accesos efectivos",
  legend,
}) {
  const viewportRef = useRef(null);
  const [zoom, setZoom] = useState(1);
  const [visibleLimit, setVisibleLimit] = useState(250);
  useEffect(() => {
    setVisibleLimit(250);
  }, [root, query, typeFilter, predicate]);
  const layout = useMemo(
    () => flattenVisibleGraph(root, query, typeFilter, predicate, visibleLimit),
    [root, query, typeFilter, predicate, visibleLimit],
  );
  const related = useMemo(
    () => relatedNodeIds(root, selectedNodeId),
    [root, selectedNodeId],
  );

  if (!layout) {
    return (
      <div className="access-view__empty" role="status">
        No hay elementos que coincidan con los filtros.
      </div>
    );
  }

  const zoomBy = (amount) =>
    setZoom((current) => Math.min(1.5, Math.max(0.55, current + amount)));
  const fitView = () => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const fitScale = Math.min(
      1,
      (viewport.clientWidth - 32) / layout.width,
      (viewport.clientHeight - 32) / layout.height,
    );
    setZoom(Math.max(0.45, fitScale));
    viewport.scrollTo({ left: 0, top: 0, behavior: "smooth" });
  };
  const resetSelection = () => onSelect(null);
  const showMore = () => setVisibleLimit((current) => current + 250);
  const positions = layout.positionedById;

  return (
    <div className="access-map">
      <div className="access-map__toolbar">
        <button
          type="button"
          onClick={() => zoomBy(0.1)}
          aria-label="Acercar diagrama"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => zoomBy(-0.1)}
          aria-label="Alejar diagrama"
        >
          −
        </button>
        <button type="button" onClick={fitView}>
          Ajustar vista
        </button>
        <button
          type="button"
          onClick={resetSelection}
          disabled={!selectedNodeId}
        >
          Restablecer selección
        </button>
        <output aria-live="polite">{Math.round(zoom * 100)}%</output>
      </div>
      <div
        className="access-map__viewport"
        ref={viewportRef}
        tabIndex={0}
        aria-label={mapLabel}
      >
        <svg
          className="access-map__canvas"
          width={layout.width * zoom}
          height={layout.height * zoom}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="group"
          aria-label={relationshipLabel}
        >
          {layout.edges.map((edge) => {
            const source = positions.get(edge.from);
            const target = positions.get(edge.to);
            if (!source || !target) return null;
            const startX = source.x + 220;
            const startY = source.y + 36;
            const endX = target.x;
            const endY = target.y + 36;
            const curve = Math.max(34, (endX - startX) / 2);
            const emphasized =
              !selectedNodeId ||
              (related.has(edge.from) && related.has(edge.to));
            return (
              <path
                key={`${edge.from}->${edge.to}`}
                className={`access-map__edge${emphasized ? "" : " is-muted"}`}
                d={`M ${startX} ${startY} C ${startX + curve} ${startY}, ${endX - curve} ${endY}, ${endX} ${endY}`}
              />
            );
          })}
          {layout.nodes.map(({ node, x, y }) => {
            const Icon = NODE_ICONS[node.type] ?? Network;
            const selected = node.id === selectedNodeId;
            const emphasized = !selectedNodeId || related.has(node.id);
            const matchedField = matchingField(node, query);
            const label = getNodeLabel(node);
            const subtitle = getNodeSubtitle(node);
            return (
              <foreignObject
                key={node.id}
                x={x}
                y={y}
                width="220"
                height="76"
                className={`access-map__node access-map__node--${node.type}${selected ? " is-selected" : ""}${emphasized ? "" : " is-muted"}`}
              >
                <button
                  type="button"
                  className="access-map__node-button"
                  onClick={() => onSelect(node)}
                  title={node.label}
                  aria-pressed={selected}
                >
                  <span className="access-map__node-heading">
                    {renderIcon ? (
                      renderIcon(node)
                    ) : (
                      <Icon size={15} aria-hidden="true" />
                    )}
                    <span>{markMatch(label, query)}</span>
                  </span>
                  {subtitle && <small>{markMatch(subtitle, query)}</small>}
                  {matchedField && (
                    <small className="access-map__matched-field">
                      {markMatch(matchedField, query)}
                    </small>
                  )}
                </button>
              </foreignObject>
            );
          })}
        </svg>
      </div>
      {layout.totalNodes > layout.nodes.length && (
        <div className="access-map__more">
          <span>
            Mostrando {layout.nodes.length} de {layout.totalNodes} nodos.
          </span>
          <button type="button" onClick={showMore}>
            Mostrar 250 más
          </button>
        </div>
      )}
      {legend ?? (
        <div className="access-map__legend" aria-label="Leyenda del mapa">
          <span>
            <i className="access-map__legend-line" /> Relación indicada por el
            árbol del usuario
          </span>
          <span>
            Los roles y accesos efectivos se muestran en ramas independientes;
            no se infiere una asignación rol→módulo.
          </span>
        </div>
      )}
    </div>
  );
}

export function EntityDetailsPanel({
  node,
  fields = [],
  onClear,
  typeLabel,
  emptyMessage = "Selecciona un nodo para consultar sus detalles.",
}) {
  if (!node) {
    return (
      <aside className="access-details">
        <div className="access-details__empty">
          <Network size={20} aria-hidden="true" />
          <p>{emptyMessage}</p>
        </div>
      </aside>
    );
  }

  return (
    <aside className="access-details" aria-label={`Detalles de ${node.label}`}>
      <header className="access-details__header">
        <div>
          <span>{typeLabel ?? node.type}</span>
          <h3>{displayLabel(node)}</h3>
        </div>
        <button type="button" onClick={onClear} aria-label="Cerrar detalles">
          ×
        </button>
      </header>
      <dl className="access-details__fields">
        {fields.map(([label, value]) => (
          <div className="access-details__field" key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}

export function AccessDetails({ root, selectedNodeId, onClear }) {
  const indexed = useMemo(() => flattenAccessTree(root), [root]);
  const selected = indexed.find(({ node }) => node.id === selectedNodeId);
  if (!selected) return <EntityDetailsPanel onClear={onClear} />;

  const { node, parent } = selected;
  const entity = node.entity;
  const fields = [];
  if (node.type === "group") {
    fields.push([
      "Tipo",
      node.groupType === "roles" ? "Roles asignados" : "Accesos efectivos",
    ]);
    fields.push(["Elementos", String(node.children.length)]);
    fields.push([
      "Relación",
      "Agrupación visual; no representa una asignación RBAC adicional",
    ]);
  } else {
    if (entity.id !== undefined) fields.push(["ID", String(entity.id)]);
    if (entity.code !== undefined) fields.push(["Código", String(entity.code)]);
    if (entity.externalName !== undefined)
      fields.push(["Nombre", String(entity.externalName)]);
    if (entity.fullName !== undefined)
      fields.push(["Nombre completo", String(entity.fullName)]);
    if (entity.internalName !== undefined)
      fields.push(["Nombre interno", String(entity.internalName)]);
    if (entity.email !== undefined)
      fields.push(["Correo", String(entity.email)]);
    if (entity.description !== undefined)
      fields.push(["Descripción", String(entity.description)]);
    if (entity.applicationId !== undefined)
      fields.push(["ID de aplicación", String(entity.applicationId)]);
    if (node.type === "application" && entity.code !== undefined) {
      fields.push(["Código de aplicación", String(entity.code)]);
    }
    if (parent) fields.push(["Agrupado bajo", parent.label]);
    if (node.type === "module")
      fields.push(["Recursos", String(node.children.length)]);
    if (node.type === "resource") {
      fields.push([
        "Permisos",
        node.children.length
          ? node.children
              .map((permission) => formatPermission(permission.entity))
              .join(", ")
          : "Sin permisos asignados",
      ]);
    }
    if (node.type === "permission" && parent)
      fields.push(["Recurso", parent.label]);
    if (node.type === "role") {
      fields.push(["Relación", "Rol asignado al usuario en esta aplicación"]);
      fields.push([
        "Acceso efectivo",
        "La respuesta no atribuye módulos ni permisos a este rol",
      ]);
    }
  }

  return (
    <EntityDetailsPanel
      node={node}
      fields={fields}
      onClear={onClear}
      typeLabel={node.type === "group" ? "Agrupación" : node.type}
    />
  );
}
