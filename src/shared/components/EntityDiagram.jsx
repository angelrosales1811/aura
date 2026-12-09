export default function EntityDiagram({ diagram, mermaidCode = "" }) {
  return (
    <div className="entity-diagram">
      <section
        className="entity-diagram__canvas"
        aria-label="Área de visualización del diagrama"
      >
        {diagram ?? (
          <div className="empty-state">
            <strong>Diagrama pendiente</strong>
            <span>La visualización de relaciones estará disponible aquí.</span>
          </div>
        )}
      </section>

      <section
        className="entity-diagram__source"
        aria-labelledby="entity-diagram-source-title"
      >
        <h2 id="entity-diagram-source-title">Código Mermaid</h2>
        {mermaidCode ? (
          <pre>{mermaidCode}</pre>
        ) : (
          <p>El código del diagrama estará disponible en una fase futura.</p>
        )}
      </section>
    </div>
  );
}
