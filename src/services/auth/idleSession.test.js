import assert from "node:assert/strict";
import { after, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const server = await createServer({
  appType: "custom",
  logLevel: "silent",
  server: { middlewareMode: true },
});
after(() => server.close());

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}

test("avisa tras 30 minutos y cierra después de 30 segundos sin confirmación", async () => {
  const { createIdleSessionMonitor } = await server.ssrLoadModule(
    "/src/services/auth/idleSession.js",
  );
  let time = 1_000_000;
  let remaining = null;
  let expires = 0;
  const monitor = createIdleSessionMonitor({
    storage: memoryStorage(),
    now: () => time,
    onChange: (value) => {
      remaining = value;
    },
    onExpire: () => {
      expires += 1;
    },
    onStorageError: () =>
      assert.fail("El almacenamiento debe estar disponible"),
  });
  assert.equal(monitor.start(), "active");
  time += 30 * 60 * 1000 - 1;
  assert.equal(monitor.check(), "active");
  time += 1;
  assert.equal(monitor.check(), "warning");
  assert.equal(remaining, 30_000);
  time += 29_999;
  monitor.activity();
  assert.equal(remaining, 1);
  time += 1;
  assert.equal(monitor.check(), "expired");
  assert.equal(monitor.confirm(), false);
  assert.equal(expires, 1);
  monitor.check();
  assert.equal(expires, 1);
});

test("la confirmación reinicia el plazo y la actividad de otra pestaña se comparte", async () => {
  const { createIdleSessionMonitor } = await server.ssrLoadModule(
    "/src/services/auth/idleSession.js",
  );
  const storage = memoryStorage();
  let time = 1_000_000;
  let expired = 0;
  const create = () =>
    createIdleSessionMonitor({
      storage,
      now: () => time,
      onChange: () => {},
      onExpire: () => {
        expired += 1;
      },
      onStorageError: () =>
        assert.fail("El almacenamiento debe estar disponible"),
    });
  const first = create();
  const second = create();
  first.start();
  second.start();
  time += 29 * 60 * 1000;
  first.activity();
  time += 29 * 60 * 1000;
  assert.equal(second.check(), "active");
  time += 60 * 1000;
  assert.equal(second.check(), "warning");
  assert.equal(second.confirm(), true);
  assert.equal(first.check(), "active");
  time += 29 * 60 * 1000;
  assert.equal(first.check(), "active");
  assert.equal(expired, 0);
});

test("la recarga conserva la inactividad y un almacenamiento fallido no detiene el control", async () => {
  const { createIdleSessionMonitor } = await server.ssrLoadModule(
    "/src/services/auth/idleSession.js",
  );
  const storage = memoryStorage();
  let time = 1_000_000;
  let expired = 0;
  let storageErrors = 0;
  const create = (selectedStorage) =>
    createIdleSessionMonitor({
      storage: selectedStorage,
      now: () => time,
      onChange: () => {},
      onExpire: () => {
        expired += 1;
      },
      onStorageError: () => {
        storageErrors += 1;
      },
    });
  create(storage).start();
  time += 30 * 60 * 1000 + 30_000;
  assert.equal(create(storage).start(), "expired");
  assert.equal(expired, 1);
  const offline = create({
    getItem() {
      throw new Error("blocked");
    },
  });
  assert.equal(offline.start(), "active");
  time += 30 * 60 * 1000 + 30_000;
  assert.equal(offline.check(), "expired");
  assert.equal(expired, 2);
  assert.equal(storageErrors, 1);
});

test("respeta una advertencia configurable de 60 segundos", async () => {
  const { createIdleSessionMonitor } = await server.ssrLoadModule(
    "/src/services/auth/idleSession.js",
  );
  let time = 1_000_000;
  let remaining;
  let expired = 0;
  const monitor = createIdleSessionMonitor({
    storage: memoryStorage(),
    now: () => time,
    config: { idleMs: 30 * 60 * 1000, warningMs: 60 * 1000 },
    onChange: (value) => {
      remaining = value;
    },
    onExpire: () => {
      expired += 1;
    },
    onStorageError: () =>
      assert.fail("El almacenamiento debe estar disponible"),
  });
  monitor.start();
  time += 30 * 60 * 1000;
  assert.equal(monitor.check(), "warning");
  assert.equal(remaining, 60_000);
  time += 59_999;
  assert.equal(monitor.check(), "warning");
  time += 1;
  assert.equal(monitor.check(), "expired");
  assert.equal(expired, 1);
});

test("el aviso muestra cuenta regresiva y una barra de progreso accesible", async () => {
  const { IdleSessionWarning } = await server.ssrLoadModule(
    "/src/modules/auth/components/IdleSessionGuard.jsx",
  );
  const html = renderToStaticMarkup(
    createElement(IdleSessionWarning, { remaining: 15_000, onConfirm() {} }),
  );
  assert.match(html, /15 segundos/);
  assert.match(html, /<progress[^>]*max="30000"[^>]*value="15000"/);
  assert.match(html, /Tiempo restante para cerrar la sesión/);
  assert.match(html, /Seguir conectado/);
});
