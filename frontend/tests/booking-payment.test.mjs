import test from "node:test";
import assert from "node:assert/strict";
import {
  confirmOnlinePaymentWithSupabase,
  createBookingWithSupabase,
  updateBookingWithSupabase,
} from "../src/lib/db/booking-supabase.ts";

const BLOCKING_STATUSES = new Set(["accepted", "confirmed"]);

function cloneRow(row) {
  return structuredClone(row);
}

/**
 * Lightweight in-memory mock of the Supabase JS query builder covering
 * select/insert/update, eq/neq/in/is/limit/order, single/maybeSingle, and the
 * partial unique index enforcing one accepted/confirmed booking per provider/date.
 */
function createMockSupabase(initialTables, hookOptions = {}) {
  const tables = {
    users: (initialTables.users || []).map(cloneRow),
    providers: (initialTables.providers || []).map(cloneRow),
    categories: (initialTables.categories || []).map(cloneRow),
    bookings: (initialTables.bookings || []).map(cloneRow),
    commissions: (initialTables.commissions || []).map(cloneRow),
  };

  function hasBlockingDateRow(providerId, eventDate, excludeId) {
    return tables.bookings.some(
      (b) =>
        b.provider_id === providerId &&
        b.event_date === eventDate &&
        BLOCKING_STATUSES.has(b.status) &&
        b.id !== excludeId
    );
  }

  function applyFilters(rows, filters) {
    return rows.filter((row) =>
      filters.every((f) => {
        if (f.type === "eq") return row[f.col] === f.val;
        if (f.type === "neq") return row[f.col] !== f.val;
        if (f.type === "in") return Array.isArray(f.val) && f.val.includes(row[f.col]);
        if (f.type === "is") return f.val === null ? row[f.col] == null : row[f.col] === f.val;
        return true;
      })
    );
  }

  function builder(table) {
    const state = {
      mode: "select",
      filters: [],
      payload: null,
      limitCount: null,
      singleMode: "many",
      skipDatePreCheck: false,
    };

    async function execute() {
      const rows = tables[table];
      if (!rows) {
        return { data: null, error: { message: `Unknown table ${table}` } };
      }

      if (state.mode === "insert") {
        const items = Array.isArray(state.payload) ? state.payload : [state.payload];
        const inserted = [];
        for (const raw of items) {
          const item = cloneRow(raw);
          if (
            table === "bookings" &&
            BLOCKING_STATUSES.has(item.status) &&
            hasBlockingDateRow(item.provider_id, item.event_date, item.id)
          ) {
            return {
              data: null,
              error: {
                code: "23505",
                message: "duplicate key value violates unique constraint bookings_provider_date_active_idx",
              },
            };
          }
          rows.push(item);
          inserted.push(cloneRow(item));
        }
        const resultData = state.singleMode === "many" ? inserted : inserted[0] || null;
        return { data: resultData, error: null };
      }

      if (state.mode === "update") {
        const matches = applyFilters(rows, state.filters);
        const updated = [];
        for (const row of matches) {
          const candidate = { ...row, ...cloneRow(state.payload) };
          if (
            table === "bookings" &&
            BLOCKING_STATUSES.has(candidate.status) &&
            hasBlockingDateRow(candidate.provider_id, candidate.event_date, candidate.id)
          ) {
            return {
              data: null,
              error: {
                code: "23505",
                message: "duplicate key value violates unique constraint bookings_provider_date_active_idx",
              },
            };
          }
        }
        for (const row of matches) {
          Object.assign(row, cloneRow(state.payload));
          updated.push(cloneRow(row));
        }
        if (state.singleMode === "single") {
          return updated[0]
            ? { data: updated[0], error: null }
            : { data: null, error: { code: "PGRST116", message: "No rows updated" } };
        }
        if (state.singleMode === "maybeSingle") {
          return { data: updated[0] || null, error: null };
        }
        return { data: updated, error: null };
      }

      // Optional hook to simulate a concurrent booking winning the date between
      // findDateConflict() and the conditional UPDATE in dbUpdateBooking/dbConfirmOnlinePayment.
      if (
        table === "bookings" &&
        typeof hookOptions.onBookingSelect === "function"
      ) {
        hookOptions.onBookingSelect(tables, state);
      }

      let matched = applyFilters(rows, state.filters).map(cloneRow);
      if (state.limitCount !== null) {
        matched = matched.slice(0, state.limitCount);
      }
      if (state.singleMode === "single") {
        return matched[0]
          ? { data: matched[0], error: null }
          : { data: null, error: { code: "PGRST116", message: "Row not found" } };
      }
      if (state.singleMode === "maybeSingle") {
        return { data: matched[0] || null, error: null };
      }
      return { data: matched, error: null };
    }

    const q = {
      select() {
        return q;
      },
      insert(payload) {
        state.mode = "insert";
        state.payload = payload;
        return q;
      },
      update(payload) {
        state.mode = "update";
        state.payload = payload;
        return q;
      },
      eq(col, val) {
        state.filters.push({ type: "eq", col, val });
        return q;
      },
      neq(col, val) {
        state.filters.push({ type: "neq", col, val });
        return q;
      },
      in(col, val) {
        state.filters.push({ type: "in", col, val });
        return q;
      },
      is(col, val) {
        state.filters.push({ type: "is", col, val });
        return q;
      },
      limit(n) {
        state.limitCount = n;
        return q;
      },
      order() {
        return q;
      },
      single() {
        state.singleMode = "single";
        return execute();
      },
      maybeSingle() {
        state.singleMode = "maybeSingle";
        return execute();
      },
      then(resolve, reject) {
        return execute().then(resolve, reject);
      },
    };

    return q;
  }

  return {
    tables,
    from(table) {
      return builder(table);
    },
  };
}

function seedFixtures() {
  const now = "2026-12-01T10:00:00.000Z";
  return {
    categories: [
      {
        id: "cat-catering",
        name: "Catering",
        slug: "catering",
        description: "Event catering",
        image_url: "/images/catering.jpg",
        icon_name: "Utensils",
        is_popular: true,
        sort_order: 1,
      },
    ],
    users: [
      {
        id: "cust-1",
        full_name: "Riya Sen",
        email: "riya@example.com",
        phone: "9876543210",
        role: "customer",
        city: "Kolkata",
        is_active: true,
        email_verified_at: now,
        token_version: 1,
        created_at: now,
      },
      {
        id: "cust-2",
        full_name: "Arjun Bose",
        email: "arjun@example.com",
        phone: "9876543211",
        role: "customer",
        city: "Kolkata",
        is_active: true,
        email_verified_at: now,
        token_version: 1,
        created_at: now,
      },
      {
        id: "prov-user-1",
        full_name: "Babul Roy",
        email: "babul@example.com",
        phone: "9876543212",
        role: "provider",
        city: "Kolkata",
        is_active: true,
        email_verified_at: now,
        token_version: 1,
        created_at: now,
      },
    ],
    providers: [
      {
        id: "prov-1",
        user_id: "prov-user-1",
        business_name: "Royal Feast Caterers",
        category_slug: "catering",
        city: "Kolkata",
        address: "Park Street",
        description: "Premium Bengali and North Indian wedding catering.",
        years_experience: 10,
        starting_price: 75000,
        profile_image: "/images/provider.jpg",
        cover_image: "/images/cover.jpg",
        portfolio_images: [],
        available_services: [
          { id: "svc-1", title: "Grand Wedding Buffet", price: 120000, description: "Full service" },
        ],
        rating_avg: 4.9,
        review_count: 12,
        is_available: true,
        is_featured: true,
        approval_status: "approved",
        created_at: now,
      },
    ],
    bookings: [],
    commissions: [],
  };
}

test("dbCreateBooking rejects date conflict when provider already has an accepted booking on that date", async () => {
  const fixtures = seedFixtures();
  fixtures.bookings.push({
    id: "bkg-accepted",
    booking_code: "SNV-2026-AAAAAA",
    customer_id: "cust-1",
    provider_id: "prov-1",
    service_name: "Grand Wedding Buffet",
    event_type: "Wedding",
    event_date: "2027-02-14",
    event_city: "Kolkata",
    event_venue: "ITC Royal",
    request_type: "booking",
    status: "accepted",
    total_deal_amount: 120000,
    advance_amount: 0,
    commission_rate: 0.02,
    payment_gateway_status: "ready_for_razorpay",
    created_at: "2026-12-01T10:00:00.000Z",
    updated_at: "2026-12-01T10:00:00.000Z",
  });

  const supabase = createMockSupabase(fixtures);

  const blocked = await createBookingWithSupabase(
    supabase,
    "cust-2",
    {
      providerId: "prov-1",
      serviceName: "Grand Wedding Buffet",
      eventType: "Reception",
      eventDate: "2027-02-14",
      eventCity: "Kolkata",
      requestType: "booking",
    }
  );
  assert.equal("error" in blocked, true);
  assert.equal(blocked.status, 409);

  // An enquiry or a booking on another date still succeeds.
  const otherDate = await createBookingWithSupabase(
    supabase,
    "cust-2",
    {
      providerId: "prov-1",
      serviceName: "Grand Wedding Buffet",
      eventType: "Reception",
      eventDate: "2027-02-15",
      eventCity: "Kolkata",
      requestType: "booking",
    }
  );
  assert.equal("booking" in otherDate, true);
  assert.equal(otherDate.booking.totalDealAmount, 120000);
});

test("dbUpdateBooking catches date conflicts before update and on concurrent 23505 race", async () => {
  const fixtures = seedFixtures();
  fixtures.bookings.push(
    {
      id: "bkg-existing",
      booking_code: "SNV-2026-111111",
      customer_id: "cust-1",
      provider_id: "prov-1",
      service_name: "Grand Wedding Buffet",
      event_type: "Wedding",
      event_date: "2027-03-10",
      event_city: "Kolkata",
      request_type: "booking",
      status: "accepted",
      total_deal_amount: 120000,
      advance_amount: 0,
      commission_rate: 0.02,
      payment_gateway_status: "ready_for_razorpay",
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-01T10:00:00.000Z",
    },
    {
      id: "bkg-pending-same-date",
      booking_code: "SNV-2026-222222",
      customer_id: "cust-2",
      provider_id: "prov-1",
      service_name: "Grand Wedding Buffet",
      event_type: "Reception",
      event_date: "2027-03-10",
      event_city: "Kolkata",
      request_type: "booking",
      status: "pending",
      total_deal_amount: 120000,
      advance_amount: 0,
      commission_rate: 0.02,
      payment_gateway_status: "ready_for_razorpay",
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-01T10:00:00.000Z",
    }
  );

  const supabase = createMockSupabase(fixtures);
  const conflict = await updateBookingWithSupabase(
    supabase,
    "bkg-pending-same-date",
    { userId: "prov-user-1", role: "provider" },
    { status: "accepted", totalDealAmount: 120000 }
  );
  assert.equal("error" in conflict, true);
  assert.equal(conflict.status, 409);

  // Now simulate a concurrent race on another date: pre-check sees no conflict,
  // then a competing booking takes the date right before UPDATE hits 23505.
  let selectCallsOnDateCheck = 0;
  const raceFixtures = seedFixtures();
  raceFixtures.bookings.push(
    {
      id: "bkg-race-a",
      booking_code: "SNV-2026-333333",
      customer_id: "cust-1",
      provider_id: "prov-1",
      service_name: "Grand Wedding Buffet",
      event_type: "Wedding",
      event_date: "2027-04-05",
      event_city: "Kolkata",
      request_type: "booking",
      status: "pending",
      total_deal_amount: 120000,
      advance_amount: 0,
      commission_rate: 0.02,
      payment_gateway_status: "ready_for_razorpay",
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-01T10:00:00.000Z",
    },
    {
      id: "bkg-race-b",
      booking_code: "SNV-2026-444444",
      customer_id: "cust-2",
      provider_id: "prov-1",
      service_name: "Grand Wedding Buffet",
      event_type: "Wedding",
      event_date: "2027-04-05",
      event_city: "Kolkata",
      request_type: "booking",
      status: "pending",
      total_deal_amount: 120000,
      advance_amount: 0,
      commission_rate: 0.02,
      payment_gateway_status: "ready_for_razorpay",
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-01T10:00:00.000Z",
    }
  );
  const raceSupabase = createMockSupabase(raceFixtures, {
    onBookingSelect(tables, state) {
      const hasInStatus = state.filters.some((f) => f.type === "in" && f.col === "status");
      if (hasInStatus) {
        selectCallsOnDateCheck += 1;
        // After findDateConflict executes its limit(1) query (which matches empty),
        // flip bkg-race-b asynchronously right before UPDATE.
        queueMicrotask(() => {
          const other = tables.bookings.find((b) => b.id === "bkg-race-b");
          if (other) other.status = "accepted";
        });
      }
    },
  });

  const raceResult = await updateBookingWithSupabase(
    raceSupabase,
    "bkg-race-a",
    { userId: "prov-user-1", role: "provider" },
    { status: "accepted", totalDealAmount: 120000 }
  );
  assert.equal(selectCallsOnDateCheck, 1);
  assert.equal("error" in raceResult, true);
  assert.equal(raceResult.status, 409);
});

test("dbConfirmOnlinePayment is idempotent across retries and enforces order and booking guards", async () => {
  const fixtures = seedFixtures();
  fixtures.bookings.push(
    {
      id: "bkg-pay",
      booking_code: "SNV-2026-555555",
      customer_id: "cust-1",
      provider_id: "prov-1",
      service_name: "Grand Wedding Buffet",
      event_type: "Wedding",
      event_date: "2027-05-20",
      event_city: "Kolkata",
      request_type: "booking",
      status: "accepted",
      total_deal_amount: 100000,
      advance_amount: 0,
      commission_rate: 0.02,
      payment_gateway_status: "order_created",
      razorpay_order_id: "order_123",
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-01T10:00:00.000Z",
    },
    {
      id: "bkg-cancelled",
      booking_code: "SNV-2026-666666",
      customer_id: "cust-1",
      provider_id: "prov-1",
      service_name: "Grand Wedding Buffet",
      event_type: "Wedding",
      event_date: "2027-05-21",
      event_city: "Kolkata",
      request_type: "booking",
      status: "cancelled",
      total_deal_amount: 100000,
      advance_amount: 0,
      commission_rate: 0.02,
      payment_gateway_status: "order_created",
      razorpay_order_id: "order_cancelled",
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-01T10:00:00.000Z",
    }
  );

  const supabase = createMockSupabase(fixtures);

  // Order mismatch rejected
  const wrongOrder = await confirmOnlinePaymentWithSupabase(
    supabase,
    "bkg-pay",
    "order_wrong",
    "pay_1"
  );
  assert.equal("error" in wrongOrder, true);
  assert.equal(wrongOrder.status, 400);

  // Closed booking rejected
  const closed = await confirmOnlinePaymentWithSupabase(
    supabase,
    "bkg-cancelled",
    "order_cancelled",
    "pay_2"
  );
  assert.equal("error" in closed, true);
  assert.equal(closed.status, 409);

  // First payment confirmation succeeds and records one commission row
  const first = await confirmOnlinePaymentWithSupabase(
    supabase,
    "bkg-pay",
    "order_123",
    "pay_first"
  );
  assert.equal("booking" in first, true);
  assert.equal(first.booking.status, "confirmed");
  assert.equal(first.booking.paymentGatewayStatus, "paid_online");
  assert.equal(first.booking.razorpayPaymentId, "pay_first");
  assert.equal(supabase.tables.commissions.length, 1);

  // Second confirmation (e.g. webhook + verify retry) is idempotent
  const second = await confirmOnlinePaymentWithSupabase(
    supabase,
    "bkg-pay",
    "order_123",
    "pay_first"
  );
  assert.equal("booking" in second, true);
  assert.equal(second.booking.status, "confirmed");
  assert.equal(second.booking.paymentGatewayStatus, "paid_online");
  assert.equal(supabase.tables.commissions.length, 1);

  // Simulate parallel caller passing initial status read before webhook flips paid_online,
  // verifying the conditional .neq("payment_gateway_status", "paid_online") fallback.
  const parallelSupabase = createMockSupabase(fixtures, {
    onBookingSelect(tables, state) {
      const selectsByIdOnly =
        state.filters.length === 1 &&
        state.filters[0].col === "id" &&
        state.singleMode === "maybeSingle";
      if (selectsByIdOnly) {
        queueMicrotask(() => {
          const row = tables.bookings.find((b) => b.id === "bkg-pay");
          if (row) {
            row.status = "confirmed";
            row.payment_gateway_status = "paid_online";
            row.razorpay_payment_id = "pay_winner";
          }
        });
      }
    },
  });
  const concurrent = await confirmOnlinePaymentWithSupabase(
    parallelSupabase,
    "bkg-pay",
    "order_123",
    "pay_loser"
  );
  assert.equal("booking" in concurrent, true);
  assert.equal(concurrent.booking.paymentGatewayStatus, "paid_online");
  assert.equal(concurrent.booking.razorpayPaymentId, "pay_winner");
  assert.equal(parallelSupabase.tables.commissions.length, 0);
});

test("dbConfirmOnlinePayment records payment fields cleanly when racing a 23505 date conflict", async () => {
  const fixtures = seedFixtures();
  fixtures.bookings.push(
    {
      id: "bkg-winner",
      booking_code: "SNV-2026-777777",
      customer_id: "cust-2",
      provider_id: "prov-1",
      service_name: "Grand Wedding Buffet",
      event_type: "Wedding",
      event_date: "2027-06-15",
      event_city: "Kolkata",
      request_type: "booking",
      status: "accepted",
      total_deal_amount: 90000,
      advance_amount: 0,
      commission_rate: 0.02,
      payment_gateway_status: "ready_for_razorpay",
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-01T10:00:00.000Z",
    },
    {
      id: "bkg-late-payer",
      booking_code: "SNV-2026-888888",
      customer_id: "cust-1",
      provider_id: "prov-1",
      service_name: "Grand Wedding Buffet",
      event_type: "Wedding",
      event_date: "2027-06-15",
      event_city: "Kolkata",
      request_type: "booking",
      status: "pending",
      total_deal_amount: 90000,
      advance_amount: 0,
      commission_rate: 0.02,
      payment_gateway_status: "order_created",
      razorpay_order_id: "order_late",
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-01T10:00:00.000Z",
    }
  );

  const supabase = createMockSupabase(fixtures);
  const res = await confirmOnlinePaymentWithSupabase(
    supabase,
    "bkg-late-payer",
    "order_late",
    "pay_late"
  );
  assert.equal("booking" in res, true);
  assert.equal(res.booking.paymentGatewayStatus, "paid_online");
  assert.equal(res.booking.razorpayPaymentId, "pay_late");
  assert.equal(res.booking.status, "pending");
});
