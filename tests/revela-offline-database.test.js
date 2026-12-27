import test from "node:test";
import assert from "node:assert/strict";
import { normalizeOfflineEvent } from "../src/services/revelaOfflineDatabase.js";
import { mapOfflineDomainMutation, shouldQueueOfflineMutation } from "../src/services/offlineHubSync.js";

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

test("maps school fee writes to append-only offline events", () => {
  const event = mapOfflineDomainMutation(
    "https://api.revelacode.co.ke/api/jumuiya/elimu/fees",
    "POST",
    { student_id: "student-01", amount: 2500, term: "Term 1" },
  );
  assert.equal(event.module, "elimu");
  assert.equal(event.entity, "fee");
  assert.equal(event.operation, "append");
});

test("maps stock adjustments to product-scoped additive movements", () => {
  const event = mapOfflineDomainMutation(
    "https://api.revelacode.co.ke/api/jumuiya/biashara/inventory/product-01/adjust",
    "POST",
    { movement_type: "add", quantity: 5 },
  );
  assert.equal(event.module, "biashara");
  assert.equal(event.entity, "inventory");
  assert.equal(event.operation, "adjust");
  assert.equal(event.record.product_id, "product-01");
});

test("maps farm soil tests with the parent farm identifier", () => {
  const event = mapOfflineDomainMutation(
    "https://api.revelacode.co.ke/api/jumuiya/shamba/farms/farm-01/soil-tests",
    "POST",
    { measured_ph: 5.8, method: "kit" },
  );
  assert.equal(event.module, "shamba");
  assert.equal(event.entity, "soil_test");
  assert.equal(event.record.farm_id, "farm-01");
});

test("maps Farmer OS crop lifecycle writes to append-only farm-scoped events", () => {
  const event = mapOfflineDomainMutation(
    "https://api.revelacode.co.ke/api/jumuiya/shamba/operations/farms/farm-01/crops/crop-01/lifecycle",
    "POST",
    { stage: "planting", notes: "North plot" },
  );
  assert.equal(event.entity, "crop_lifecycle");
  assert.equal(event.operation, "append");
  assert.equal(event.record.farm_id, "farm-01");
  assert.equal(event.record.crop_id, "crop-01");
  const local = normalizeOfflineEvent({ ...event, scope: "user:123", eventId: "crop-stage-01" });
  assert.equal(local.table, "crop_journey");
  assert.equal(local.sync_status, "pending");
});

test("maps Farmer OS livestock production and veterinary writes", () => {
  const production = mapOfflineDomainMutation(
    "https://api.revelacode.co.ke/api/jumuiya/shamba/operations/farms/farm-01/livestock/group-01/production",
    "POST",
    { record_type: "milk", quantity: 12, recorded_at: "2026-12-26T08:00:00Z" },
  );
  const veterinary = mapOfflineDomainMutation(
    "https://api.revelacode.co.ke/api/jumuiya/shamba/operations/farms/farm-01/livestock/group-01/veterinary",
    "POST",
    { record_type: "vaccination", occurred_at: "2026-12-26T08:00:00Z" },
  );
  assert.equal(production.entity, "livestock_production");
  assert.equal(production.record.group_id, "group-01");
  assert.equal(veterinary.entity, "veterinary_record");
  assert.equal(veterinary.record.group_id, "group-01");
});

test("maps Farmer OS plot, livestock group and task updates with stable IDs", () => {
  const plot = mapOfflineDomainMutation(
    "https://api.revelacode.co.ke/api/jumuiya/shamba/operations/farms/farm-01/plots/plot-01",
    "PATCH",
    { name: "Upper field" },
  );
  const group = mapOfflineDomainMutation(
    "https://api.revelacode.co.ke/api/jumuiya/shamba/operations/farms/farm-01/livestock/group-01",
    "PATCH",
    { count: 18 },
  );
  const task = mapOfflineDomainMutation(
    "https://api.revelacode.co.ke/api/jumuiya/shamba/operations/farms/farm-01/tasks/task-01",
    "PATCH",
    { status: "completed" },
  );
  assert.equal(plot.recordId, "plot-01");
  assert.equal(group.recordId, "group-01");
  assert.equal(task.recordId, "task-01");
});

test("does not make payment processing replayable offline", () => {
  const event = mapOfflineDomainMutation(
    "https://api.revelacode.co.ke/api/jumuiya/payments/daraja/charge",
    "POST",
    { amount: 2500, phone_number: "254700000000" },
  );
  assert.equal(event, null);
});

test("does not make school invitations replayable offline", () => {
  const event = mapOfflineDomainMutation(
    "https://api.revelacode.co.ke/api/jumuiya/elimu/staff/invite",
    "POST",
    { email: "teacher@example.com", role: "teacher" },
  );
  assert.equal(event, null);
});

test("ambiguous network outcomes are held for explicit reconciliation", () => {
  const event = normalizeOfflineEvent({
    scope: "user:123",
    module: "biashara",
    entity: "sale",
    operation: "append",
    record: { total: 850 },
    eventId: "sale-uncertain-01",
    syncStatus: "reconciliation_required",
  });
  assert.equal(event.sync_status, "reconciliation_required");
});

test("ordinary offline events remain eligible for automatic retry", () => {
  const event = normalizeOfflineEvent({
    scope: "user:123",
    module: "elimu",
    entity: "student",
    operation: "create",
    record: { full_name: "Brian Otieno" },
    eventId: "student-offline-02",
  });
  assert.equal(event.sync_status, "pending");
});


test("rejects modules without a server-side batch-sync contract", () => {
  for (const module of ["faith", "identity", "community"]) {
    assert.throws(() => normalizeOfflineEvent({
      scope: "user:123",
      module,
      entity: "note",
      operation: "create",
      record: { text: "Local draft" },
      eventId: "unsupported-" + module,
    }), /require their own domain-specific sync contracts/);
  }
});

test("keeps school attendance and assessments append-only in the local database", () => {
  const attendance = normalizeOfflineEvent({
    scope: "user:123",
    module: "elimu",
    entity: "attendance",
    operation: "append",
    record: { student_id: "student-01", date: "2026-12-03", status: "present" },
    eventId: "attendance-01",
  });
  const assessment = normalizeOfflineEvent({
    scope: "user:123",
    module: "elimu",
    entity: "assessment",
    operation: "append",
    record: { student_id: "student-01", score: 82 },
    eventId: "assessment-01",
  });
  assert.equal(attendance.table, "attendance");
  assert.equal(assessment.table, "assessments");
  assert.throws(() => normalizeOfflineEvent({
    scope: "user:123",
    module: "elimu",
    entity: "attendance",
    operation: "update",
    recordId: "attendance-01",
    record: { status: "absent" },
  }), /append-only/);
});

test("maps Shamba append events to stable local entity tables", () => {
  const soilTest = normalizeOfflineEvent({
    scope: "user:123",
    module: "shamba",
    entity: "soil_test",
    operation: "append",
    record: { farm_id: "farm-01", measured_ph: 5.8 },
    eventId: "soil-01",
  });
  const harvest = normalizeOfflineEvent({
    scope: "user:123",
    module: "shamba",
    entity: "harvest",
    operation: "append",
    record: { farm_id: "farm-01", quantity: 12 },
    eventId: "harvest-01",
  });
  assert.equal(soilTest.table, "soil_tests");
  assert.equal(harvest.table, "harvests");
});


test("rejects offline event types not supported by the backend domain processor", () => {
  const invalidEvents = [
    { module: "elimu", entity: "student", operation: "delete" },
    { module: "elimu", entity: "attendance", operation: "update" },
    { module: "biashara", entity: "inventory", operation: "update" },
    { module: "shamba", entity: "harvest", operation: "update" },
    { module: "shamba", entity: "farm_profile", operation: "create" },
  ];
  for (const item of invalidEvents) {
    assert.throws(() => normalizeOfflineEvent({
      scope: "user:123",
      ...item,
      record: { id: "record-01" },
      eventId: "invalid-" + item.module + "-" + item.entity + "-" + item.operation,
    }), /Unsupported offline (event|operation)|append-only/);
  }
});


test("does not queue generic community and marketplace writes without server idempotency", () => {
  assert.equal(shouldQueueOfflineMutation(
    "https://api.revelacode.co.ke/api/jumuiya/community/posts",
    "POST",
    { body: "A community post" },
  ), false);
  assert.equal(shouldQueueOfflineMutation(
    "https://api.revelacode.co.ke/api/jumuiya/marketplace/listings",
    "POST",
    { title: "Listing" },
  ), false);
});

test("keeps only verified state-setting profile and idempotent history writes in generic queue", () => {
  assert.equal(shouldQueueOfflineMutation(
    "https://api.revelacode.co.ke/api/jumuiya/identity/profile",
    "PUT",
    { display_name: "William" },
  ), true);
  assert.equal(shouldQueueOfflineMutation(
    "https://api.revelacode.co.ke/api/user/history",
    "POST",
    { id: "history-event-01", title: "Opened Faith" },
  ), true);
  assert.equal(shouldQueueOfflineMutation(
    "https://api.revelacode.co.ke/api/jumuiya/identity/profile",
    "POST",
    { display_name: "William" },
  ), false);
});

test("maps farm ledger POSTs to append-only offline transaction events", () => {
  const event = mapOfflineDomainMutation(
    "https://api.revelacode.co.ke/api/jumuiya/shamba/operations/farms/farm-01/ledger",
    "POST",
    { entry_type: "expense", amount: 250, category: "feed", description: "Dairy feed" },
  );
  assert.equal(event.module, "shamba");
  assert.equal(event.entity, "farm_ledger");
  assert.equal(event.operation, "append");
  assert.equal(event.record.farm_id, "farm-01");
  const local = normalizeOfflineEvent({ ...event, scope: "user:123", eventId: "ledger-entry-01" });
  assert.equal(local.table, "transactions");
  assert.equal(local.sync_status, "pending");
});

test("maps individual livestock registration to append-only offline animal events", () => {
  const event = mapOfflineDomainMutation(
    "https://api.revelacode.co.ke/api/jumuiya/shamba/operations/farms/farm-01/livestock/group-01/animals",
    "POST",
    { animal_tag: "cow-001", sex: "female" },
  );
  assert.equal(event.module, "shamba");
  assert.equal(event.entity, "livestock_animal");
  assert.equal(event.operation, "append");
  assert.equal(event.record.group_id, "group-01");
  const local = normalizeOfflineEvent({ ...event, scope: "user:123", eventId: "animal-01" });
  assert.equal(local.table, "livestock_animals");
  assert.equal(local.sync_status, "pending");
});
