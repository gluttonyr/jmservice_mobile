export interface AdminDashboardStats {
  usersTotal: number;
  usersNewToday: number;
  usersOnline: number;
  supportTotal: number;
  forumMessages: number;
}

export interface StatsTotal {
  montant: number;
  nombre: number;
}

export interface StatsSplit {
  nom: string;
  depots: number;
  retraits: number;
  nombre: number;
}

/** GET /admin/stats/transactions: validated amounts between two days (Lomé time), both included. */
export interface TransactionStats {
  du: string;
  au: string;
  depots: StatsTotal;
  retraits: StatsTotal;
  solde: number;
  autres: { enCours: number; rejetees: number; annulees: number };
  parJour: { jour: string; depots: number; retraits: number; nombre: number }[];
  parOperateur: StatsSplit[];
  parBookmaker: StatsSplit[];
}
