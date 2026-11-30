import api from '@/data_api/lib/api';
import { logError } from '@/data_api/lib/logger';
import { AdminDashboardStats, TransactionStats } from '@/data_api/models/stats.types';

type ApiResponse<T> = { data: T; message?: string; status?: number };

export const statsService = {
  getAdminDashboardStats: async (): Promise<AdminDashboardStats> => {
    try {
      const response = await api.get<ApiResponse<AdminDashboardStats>>('/admin/stats');
      return response.data;
    } catch (error) {
      logError('Get admin dashboard stats failed');
      throw error;
    }
  },

  /** Deposits and withdrawals from `du` to `au` (YYYY-MM-DD, both included). */
  getTransactionStats: async (du: string, au: string): Promise<TransactionStats> => {
    try {
      const response = await api.get<ApiResponse<TransactionStats>>('/admin/stats/transactions', { params: { du, au } });
      return response.data;
    } catch (error) {
      logError('Get transaction stats failed');
      throw error;
    }
  },
};
