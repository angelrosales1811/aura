export default function RelationCards({ items = [] }) {
  const relations = Array.isArray(items) ? items : [];

  if (relations.length === 0) {
    return (
      <div className="empty-state" role="status">
        <strong>Sin relaciones para mostrar</strong>
        <span>Las relaciones asociadas aparecerán aquí.</span>
      </div>
    );
  }

  return (
    <div className="relation-cards">
      {relations.map((item, index) => (
        <article key={item.id ?? item.label ?? index} className="relation-card">
          <span className="relation-card__label">{item.label}</span>
          <strong className="relation-card__value">{item.value}</strong>
          {item.description && (
            <span className="relation-card__description">
              {item.description}
            </span>
          )}
        </article>
      ))}
    </div>
  );
}
