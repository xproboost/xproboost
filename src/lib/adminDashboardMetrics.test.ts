import { describe, expect, it } from "vitest";
import { parseAdminDashboardMetrics } from "./adminDashboardMetrics";

const validMetrics = {
  users: 2,
  boosters: 1,
  clients: 1,
  total_orders: 3,
  new_orders: 1,
  completed_orders: 1,
  in_progress_orders: 1,
  cancelled_orders: 0,
  today_orders: 2,
  today_revenue: 30,
  today_commission: 3,
  month_revenue: 60,
  month_commission: 6,
  month_booster_payout: 30,
  pending_withdrawals: 0,
  pending_kyc: 0,
  active_auctions: 0,
  open_disputes: 0,
  marketplace_listings: 0,
  daily: [{ day: "2026-12-10", orders: 2, revenue: 30 }],
  recent_orders: [{
    id: "order-1",
    status: "completed",
    final_price: 20,
    created_at: "2026-12-10T12:00:00Z",
    client_name: "Test Client",
    package_name: "Rank Boost",
    game_name: "Test Game",
  }],
};

describe("parseAdminDashboardMetrics", () => {
  it("maps the database aggregate contract to typed dashboard data", () => {
    const result = parseAdminDashboardMetrics(validMetrics);

    expect(result.stats.totalOrders).toBe(3);
    expect(result.stats.todayRevenue).toBe(30);
    expect(result.daily).toEqual([{ day: "2026-12-10", orders: 2, revenue: 30 }]);
    expect(result.recentOrders[0]?.client_name).toBe("Test Client");
  });

  it("rejects malformed numeric values instead of displaying misleading zeros", () => {
    expect(() => parseAdminDashboardMetrics({ ...validMetrics, month_revenue: "60" })).toThrow(
      "month_revenue must be a finite number",
    );
  });

  it("rejects malformed daily buckets", () => {
    expect(() => parseAdminDashboardMetrics({ ...validMetrics, daily: [{ day: "today", orders: 2, revenue: 30 }] })).toThrow(
      "daily day must use YYYY-MM-DD",
    );
  });
});
