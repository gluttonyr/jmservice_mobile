import api from '@/data_api/lib/api';
import { logError } from '@/data_api/lib/logger';
import { Bookmaker } from '@/data_api/models/bookmaker.types';

export const bookmakerService = {
  getAll: async (): Promise<Bookmaker[]> => {
    try {
      const response = await api.get<any>('/bookmakers');
      return response.data;
    } catch (error) {
      logError('Get bookmakers failed');
      throw error;
    }
  },
  /** Admin: every bookmaker, hidden ones too. */
  getAllForAdmin: async (): Promise<Bookmaker[]> => {
    try {
      const response = await api.get<any>('/bookmakers/admin');
      return response.data;
    } catch (error) {
      logError('Get admin bookmakers failed');
      throw error;
    }
  },
  update: async (trackingId: string, data: { depotActif?: boolean; retraitActif?: boolean; active?: boolean }): Promise<Bookmaker> => {
    try {
      const response = await api.put<any>(`/bookmakers/${trackingId}`, data);
      return response.data;
    } catch (error) {
      logError('Update bookmaker failed');
      throw error;
    }
  },
};
