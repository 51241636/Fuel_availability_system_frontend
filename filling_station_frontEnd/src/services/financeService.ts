import api from "./Api";

export interface ExpenseRecord {
  _id: string;
  station: {
    _id: string;
    stationName: string;
    stationAddress?: string;
  };
  category: string;
  amount: number;
  date: string;
  title: string;
  note?: string;
  createdAt?: string;
}

export interface SaleRecord {
  _id: string;
  station: {
    _id: string;
    stationName: string;
    stationAddress?: string;
  };
  date: string;
  fuelType: string;
  litersSold: number;
  sellingPricePerLiter: number;
  costPricePerLiter: number;
  totalRevenue: number;
  totalCost: number;
  note?: string;
  createdAt?: string;
}

export interface ProfitLossMetrics {
  totalRevenue: number;
  totalFuelCost: number;
  totalExpenses: number;
  grossProfit: number;
  netProfitLoss: number;
  status: "PROFIT" | "LOSS";
  profitMargin: number;
  totalLitersSold: number;
  salesCount: number;
  expensesCount: number;
}

export interface ProfitLossSummary {
  period: "daily" | "monthly" | "all";
  dateRange: {
    start: string | null;
    end: string | null;
  };
  stationId: string;
  stations: Array<{
    _id: string;
    stationName: string;
    stationAddress: string;
  }>;
  metrics: ProfitLossMetrics;
  expenseBreakdown: Record<string, number>;
  fuelSalesBreakdown: Record<
    string,
    { liters: number; revenue: number; cost: number; profit: number }
  >;
  recentSales: SaleRecord[];
  recentExpenses: ExpenseRecord[];
}

export const fetchProfitLossSummary = async (
  stationId?: string,
  period: "daily" | "monthly" | "all" = "daily",
  date?: string,
): Promise<ProfitLossSummary> => {
  const params = new URLSearchParams();
  if (stationId && stationId !== "all") {
    params.append("stationId", stationId);
  }
  if (period) {
    params.append("period", period);
  }
  if (date) {
    params.append("date", date);
  }

  const response = await api.get(`/finance/profit-loss?${params.toString()}`);
  return response.data?.summary;
};

export const createExpense = async (data: {
  stationId: string;
  category: string;
  amount: number;
  title: string;
  date?: string;
  note?: string;
}) => {
  const response = await api.post("/finance/expense", data);
  return response.data;
};

export const createSale = async (data: {
  stationId: string;
  fuelType: string;
  litersSold?: number;
  sellingPricePerLiter?: number;
  costPricePerLiter?: number;
  totalRevenue?: number;
  totalCost?: number;
  date?: string;
  note?: string;
}) => {
  const response = await api.post("/finance/sale", data);
  return response.data;
};

export const removeExpense = async (id: string) => {
  const response = await api.delete(`/finance/expense/${id}`);
  return response.data;
};

export const removeSale = async (id: string) => {
  const response = await api.delete(`/finance/sale/${id}`);
  return response.data;
};
