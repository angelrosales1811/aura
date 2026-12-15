import assert from "node:assert/strict";
import { after, test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
});
after(() => server.close());

const { default: CatalogModalHeader } = await server.ssrLoadModule(
  "/src/shared/components/CatalogModalHeader.jsx",
);

function renderHeader(record, statusLabel) {
  return renderToStaticMarkup(
    React.createElement(CatalogModalHeader, {
      title: "Consultar Aplicación",
      titleId: "catalog-modal-title",
      record,
      onCopy: () => {},
      statusLabel,
    }),
  );
}

test("shows the identifier and inactive status in the header", () => {
  const html = renderHeader({ id: "record-123", active: false }, "STATUS");
  assert.match(html, /<h2 id="catalog-modal-title">Consultar Aplicación<\/h2>/);
  assert.match(html, /ID:/);
  assert.match(html, /record-123/);
  assert.match(html, /STATU:/);
  assert.match(html, /catalog-status--inactive/);
  assert.match(html, /Inactivo/);
});

test("does not invent missing metadata or mark an unknown status inactive", () => {
  const missing = renderHeader({});
  assert.doesNotMatch(missing, /catalog-modal__header-info/);

  const unknown = renderHeader({ active: null });
  assert.match(unknown, /Status: Sin información/);
  assert.doesNotMatch(unknown, /catalog-status--inactive/);
});
