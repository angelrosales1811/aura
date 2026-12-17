import assert from "node:assert/strict";
import test from "node:test";
import {
  AuditContractError,
  calculateAuditPagination,
  normalizeAuditPage,
} from "../../../shared/utils/auditModel.js";
import {
  auditTransition,
  compareNavigationAudit,
  describeNavigationAction,
  navigationAuditMetrics,
  simulationSubject,
  sortAuditTimeline,
} from "./navigationHistoryModel.js";

test("validates paginated audit response and preserves string IDs and failure", () => {
  const response = {
    page: 5,
    limit: 20,
    total: 86,
    items: [
      {
        id: "418",
        action: "SIMULATE_USER_MENU",
        application_id: "app",
        success: false,
        userId: "actor",
        newValues: { simulatedUserId: "subject" },
      },
    ],
  };
  const model = normalizeAuditPage(response);
  assert.deepEqual(calculateAuditPagination(model), {
    totalPages: 5,
    start: 81,
    end: 81,
  });
  assert.equal(model.items[0].id, "418");
  assert.equal(model.items[0].applicationId, "app");
  assert.equal(model.items[0].success, false);
  assert.equal(simulationSubject(model.items[0]).id, "subject");
  assert.equal(model.items[0].userId, "actor");
  assert.throws(
    () => normalizeAuditPage({ ...response, items: {} }),
    AuditContractError,
  );
  assert.deepEqual(
    calculateAuditPagination({ page: 1, limit: 20, total: 0, items: [] }),
    { totalPages: 0, start: 0, end: 0 },
  );
});

test("separates known simulations, unknown actions, state transitions and page metrics", () => {
  const events = [
    {
      action: "SIMULATE_USER_MENU",
      userId: "actor",
      newValues: { simulatedUserId: "subject" },
      success: true,
      createdAt: "2026-12-17T00:00:00.000Z",
    },
    {
      action: "SIMULATE_ROLE_MENU",
      newValues: { simulatedRoleId: "role" },
      success: false,
    },
    {
      action: "FUTURE_ACTION",
      oldValues: { active: true },
      newValues: { active: false },
      success: true,
    },
  ];
  assert.equal(describeNavigationAction("FUTURE_ACTION").category, "other");
  assert.equal(simulationSubject(events[1]).id, "role");
  assert.equal(auditTransition(events[2]), "Activo → Inactivo");
  assert.equal(
    auditTransition({ action: "ACTIVATE" }),
    "Transición no disponible",
  );
  assert.equal(navigationAuditMetrics(events).simulations, 2);
  assert.equal(navigationAuditMetrics(events).failed, 1);
});

test("compares menu-item reorder by stable id and separates metadata", () => {
  const event = {
    entityName: "menu_menu_item",
    action: "BULK_REPLACE_MENU_MENU_ITEMS",
    oldValues: [
      { menuItemId: "a", displayOrder: 0, updated_at: "a" },
      { menuItemId: "b", displayOrder: 1 },
    ],
    newValues: [
      { menuItemId: "b", displayOrder: 0 },
      { menuItemId: "a", displayOrder: 1, updated_at: "b" },
    ],
  };
  const changes = compareNavigationAudit(event).differences.filter(
    (difference) => difference.type !== "UNCHANGED",
  );
  assert.equal(
    changes.filter((difference) => difference.field === "displayOrder").length,
    2,
  );
  assert.equal(changes.filter((difference) => difference.metadata).length, 1);
  assert.equal(
    changes.some(
      (difference) =>
        difference.type === "ADDED" || difference.type === "REMOVED",
    ),
    false,
  );
});

test("sorts timeline chronologically without mutating events and leaves invalid dates last", () => {
  const events = [
    { id: "invalid", createdAt: null },
    { id: "new", createdAt: "2026-12-17T00:00:00Z" },
    { id: "old", createdAt: "2026-12-15T00:00:00Z" },
  ];
  assert.deepEqual(
    sortAuditTimeline(events, true).map((event) => event.id),
    ["old", "new", "invalid"],
  );
  assert.deepEqual(
    sortAuditTimeline(events, false).map((event) => event.id),
    ["new", "old", "invalid"],
  );
  assert.equal(events[0].id, "invalid");
});
