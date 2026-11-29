import test from "node:test";
import assert from "node:assert/strict";
import { normalizeOfflineEvent } from "../src/services/revelaOfflineDatabase.js";

test("normalizes a student create event for local outbox", () => {
  const event = normalizeOfflineEvent({
    scope: "user:123",
    module: "elimu",
    entity: "student",
    operation: "create",
    recordId: "student-01",
    record: { full_name: "Brian Otieno" },
    eventId: "device-01:student-01",
    deviceId: "device-01",
  });
  assert.equal(event.record_id, "student-01");
  assert.equal(event.table, "students");
  assert.equal(event.event_id, "device-01:student-01");
});

test("financial records cannot be updated in place", () => {
  assert.throws(() => normalizeOfflineEvent({
    scope: "user:123",
    module: "biashara",
    entity: "inventory",
    operation: "update",
    recordId: "stock-01",
    record: { quantity: 7 },
  }), /append-only/);
});

test("financial event records use append-only table mapping", () => {
  const event = normalizeOfflineEvent({
    scope: "user:123",
    module: "elimu",
    entity: "fee",
    operation: "append",
    record: { amount: 1500 },
    eventId: "evt-1",
  });
  assert.equal(event.table, "fees");
});

test("update events require a stable record identifier", () => {
  assert.throws(() => normalizeOfflineEvent({
    scope: "user:123",
    module: "elimu",
    entity: "student",
    operation: "update",
    record: { full_name: "Brian" },
  }), /recordId is required/);
});
