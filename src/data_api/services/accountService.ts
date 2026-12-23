import api from '@/data_api/lib/api';
import { logError } from '@/data_api/lib/logger';

/** Account found by the admin search (forgotten password). */
export interface FoundAccount {
  id: number;
  trackingId: string;
  nom: string;
  telephone: string | null;
  email: string | null;
  role: string;
  active: boolean;
  createdAt: string;
}

export const accountService = {
  /** Phone number (or its end), name or email; at least 3 characters. */
  lookup: async (q: string): Promise<FoundAccount[]> => {
    try {
      const response = await api.get<any>(`/users/admin/lookup?q=${encodeURIComponent(q)}`);
      return response.data;
    } catch (error) {
      logError('Account lookup failed');
      throw error;
    }
  },
  /** Gives the account a new password chosen by the admin. */
  resetPassword: async (id: number, password: string): Promise<void> => {
    try {
      await api.post<any>('/users/update_password', { id, password });
    } catch (error) {
      logError('Password reset failed');
      throw error;
    }
  },
};
