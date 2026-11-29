export interface AppNotification {
  trackingId: string;
  title: string;
  body: string;
  imageUrl?: string | null;
  createdAt: string;
  /** What the notification opens, e.g. "coupon:<id>" (older servers: absent). */
  link?: string | null;
  /** Coupon notifications carry their coupon, shown as a small ticket. */
  coupon?: import('./coupon.types').Coupon | null;
}

export interface AppNotificationPage {
  items: AppNotification[];
  hasMore: boolean;
  nextCursor: number | null;
}
