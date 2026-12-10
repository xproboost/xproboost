export type DashboardStats = {
  users: number;
  boosters: number;
  clients: number;
  totalOrders: number;
  newOrders: number;
  completed: number;
  inProgress: number;
  cancelled: number;
  todayOrders: number;
  todayRevenue: number;
  todayCommission: number;
  monthRevenue: number;
  monthCommission: number;
  monthBoosterPayout: number;
  pendingWithdrawals: number;
  pendingKYC: number;
  activeAuctions: number;
  openDisputes: number;
  marketplaceListings: number;
};

export type DashboardDailyMetric = {
  day: string;
  orders: number;
  revenue: number;
};

export type DashboardRecentOrder = {
  id: string;
  status: string;
  final_price: number;
  created_at: string;
  client_name: string;
  package_name: string | null;
  game_name: string | null;
};

export type AdminDashboardMetrics = {
  stats: DashboardStats;
  daily: DashboardDailyMetric[];
  recentOrders: DashboardRecentOrder[];
};

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`Invalid dashboard response: ${label} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function readNumber(record: Record<string, unknown>, key: string): number {
  const value = record[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Invalid dashboard response: ${key} must be a finite number.`);
  }
  return value;
}

function readString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== "string") {
    throw new Error(`Invalid dashboard response: ${key} must be a string.`);
  }
  return value;
}

function readNullableString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  if (value === null) return null;
  if (typeof value !== "string") {
    throw new Error(`Invalid dashboard response: ${key} must be a string or null.`);
  }
  return value;
}

export function parseAdminDashboardMetrics(value: unknown): AdminDashboardMetrics {
  const root = asRecord(value, "root");
  const dailyValue = root.daily;
  const recentValue = root.recent_orders;

  if (!Array.isArray(dailyValue) || !Array.isArray(recentValue)) {
    throw new Error("Invalid dashboard response: daily and recent_orders must be arrays.");
  }

  const daily = dailyValue.map((entry) => {
    const row = asRecord(entry, "daily row");
    const day = readString(row, "day");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      throw new Error("Invalid dashboard response: daily day must use YYYY-MM-DD.");
    }
    return {
      day,
      orders: readNumber(row, "orders"),
      revenue: readNumber(row, "revenue"),
    };
  });

  const recentOrders = recentValue.map((entry) => {
    const row = asRecord(entry, "recent order");
    return {
      id: readString(row, "id"),
      status: readString(row, "status"),
      final_price: readNumber(row, "final_price"),
      created_at: readString(row, "created_at"),
      client_name: readString(row, "client_name"),
      package_name: readNullableString(row, "package_name"),
      game_name: readNullableString(row, "game_name"),
    };
  });

  return {
    stats: {
      users: readNumber(root, "users"),
      boosters: readNumber(root, "boosters"),
      clients: readNumber(root, "clients"),
      totalOrders: readNumber(root, "total_orders"),
      newOrders: readNumber(root, "new_orders"),
      completed: readNumber(root, "completed_orders"),
      inProgress: readNumber(root, "in_progress_orders"),
      cancelled: readNumber(root, "cancelled_orders"),
      todayOrders: readNumber(root, "today_orders"),
      todayRevenue: readNumber(root, "today_revenue"),
      todayCommission: readNumber(root, "today_commission"),
      monthRevenue: readNumber(root, "month_revenue"),
      monthCommission: readNumber(root, "month_commission"),
      monthBoosterPayout: readNumber(root, "month_booster_payout"),
      pendingWithdrawals: readNumber(root, "pending_withdrawals"),
      pendingKYC: readNumber(root, "pending_kyc"),
      activeAuctions: readNumber(root, "active_auctions"),
      openDisputes: readNumber(root, "open_disputes"),
      marketplaceListings: readNumber(root, "marketplace_listings"),
    },
    daily,
    recentOrders,
  };
}
