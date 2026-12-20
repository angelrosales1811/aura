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

const { default: ModalBackdrop } = await server.ssrLoadModule(
  "/src/shared/components/ModalBackdrop.jsx",
);
const { default: ActionDialog } = await server.ssrLoadModule(
  "/src/shared/components/ActionDialog.jsx",
);

test("the shared backdrop does not dismiss its contents on pointer or keyboard events", () => {
  const child = React.createElement("button", null, "Cerrar");
  const backdrop = ModalBackdrop({ children: child });

  assert.equal(backdrop.type, "div");
  assert.equal(backdrop.props.className, "modal-backdrop");
  assert.equal(backdrop.props.children, child);
  assert.equal(backdrop.props.onClick, undefined);
  assert.equal(backdrop.props.onMouseDown, undefined);
  assert.equal(backdrop.props.onKeyDown, undefined);
});

test("action dialogs expose only the requested actions and disable them while saving", () => {
  const confirmation = renderToStaticMarkup(
    React.createElement(ActionDialog, {
      title: "Confirmar",
      message: "¿Continuar?",
      onCancel: () => {},
      onConfirm: () => {},
      confirmLabel: "Confirmar",
      disabled: true,
    }),
  );
  assert.match(confirmation, /role="alertdialog"/);
  assert.match(confirmation, /aria-describedby="action-dialog-message"/);
  assert.match(confirmation, /disabled="">Cancelar<\/button>/);
  assert.match(confirmation, /disabled="">Confirmar<\/button>/);

  const alert = renderToStaticMarkup(
    React.createElement(ActionDialog, {
      title: "Error",
      message: "No fue posible continuar",
      onConfirm: () => {},
    }),
  );
  assert.match(alert, />Aceptar<\/button>/);
  assert.doesNotMatch(alert, />Cancelar<\/button>/);
});
