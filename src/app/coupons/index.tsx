import { ImagePreviewModal } from '@/components/ImagePreviewModel';
import { CouponTicket } from '@/components/coupons/CouponTicket';
import { FlowHeader, OrbitBackground } from '@/components/orbit';
import { Colors } from '@/constants/colors';
import { Font } from '@/constants/fonts';
import type { Coupon } from '@/data_api/models/coupon.types';
import { couponService } from '@/data_api/services/couponService';
import { socketService } from '@/data_api/services/socketService';
import { router, useFocusEffect } from 'expo-router';
import { Ticket } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const dayKey = (iso: string) => new Date(iso).toDateString();

function dayLabel(iso: string) {
  const d = new Date(iso);
  if (d.toDateString() === new Date().toDateString()) return 'Aujourd’hui';
  if (d.toDateString() === new Date(Date.now() - 86_400_000).toDateString()) return 'Hier';
  const label = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Every coupon of the day, newest first, grouped by day; pages back in time; live (socket). */
export default function CouponsScreen() {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<Coupon[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [zoom, setZoom] = useState<string | null>(null);
  const busy = useRef(false);

  const load = useCallback(async () => {
    try {
      const page = await couponService.list(undefined, 20);
      setItems(page.items);
      setHasMore(page.hasMore);
    } catch { /* keep what is shown */ } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadMore = async () => {
    if (busy.current || !hasMore || !items.length) return;
    busy.current = true;
    setLoadingMore(true);
    try {
      const page = await couponService.list(items[items.length - 1].createdAt, 20);
      setItems((list) => [...list, ...page.items.filter((c) => !list.some((x) => x.id === c.id))]);
      setHasMore(page.hasMore);
    } catch { /* retried on the next scroll */ } finally {
      busy.current = false;
      setLoadingMore(false);
    }
  };

  useFocusEffect(useCallback(() => {
    void load();
    const socket = socketService.getSocket();
    const onChange = () => void load();
    socket?.on('couponsChanged', onChange);
    return () => { socket?.off('couponsChanged', onChange); };
  }, [load]));

  const sections = useMemo(() => {
    const groups: { key: string; iso: string; data: Coupon[] }[] = [];
    for (const c of items) {
      const key = dayKey(c.createdAt);
      const group = groups.find((g) => g.key === key);
      if (group) group.data.push(c);
      else groups.push({ key, iso: c.createdAt, data: [c] });
    }
    return groups;
  }, [items]);

  return (
    <OrbitBackground orbits={false}>
      <FlowHeader title="Coupons du jour" subtitle="Touchez un code pour le copier" onBack={() => router.back()} top={insets.top} />
      {loading ? <ActivityIndicator color={Colors.goldText} style={{ marginTop: 60 }} /> : (
        <SectionList
          sections={sections}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 32 }}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => {
            const d = new Date(section.iso);
            const isToday = d.toDateString() === new Date().toDateString();
            return (
              <View style={s.day}>
                <View style={[s.dayBox, isToday && s.dayBoxToday]}>
                  <Text style={[s.dayNum, isToday && { color: Colors.onGold }]}>{d.getDate()}</Text>
                  <Text style={[s.dayMonth, isToday && { color: Colors.onGold }]}>
                    {d.toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '').toUpperCase()}
                  </Text>
                </View>
                <View>
                  <Text style={s.dayLabel}>{dayLabel(section.iso)}</Text>
                  <Text style={s.sub}>{section.data.length} coupon{section.data.length > 1 ? 's' : ''}</Text>
                </View>
              </View>
            );
          }}
          renderItem={({ item }) => (
            <View style={{ marginBottom: 14 }}>
              <CouponTicket
                coupon={item}
                onZoom={() => setZoom(item.imageUrl)}
                onOpen={() => router.push({ pathname: '/coupons/[id]', params: { id: item.id } } as any)}
              />
            </View>
          )}
          ListEmptyComponent={(
            <View style={s.empty}>
              <View style={s.emptyIcon}><Ticket color={Colors.onGold} size={30} /></View>
              <Text style={s.emptyText}>Aucun coupon pour le moment. Revenez bientôt !</Text>
            </View>
          )}
          onEndReached={() => void loadMore()}
          onEndReachedThreshold={0.4}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={Colors.goldText} style={{ padding: 16 }} /> : null}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={Colors.goldText} />}
        />
      )}
      <ImagePreviewModal uri={zoom} onClose={() => setZoom(null)} />
    </OrbitBackground>
  );
}

const s = StyleSheet.create({
  sub: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 12 },
  day: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12, paddingBottom: 14 },
  dayBox: { width: 48, height: 52, borderRadius: 14, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  dayBoxToday: { backgroundColor: Colors.gold, borderColor: Colors.gold },
  dayNum: { color: Colors.chrome, fontFamily: Font.title, fontSize: 20, lineHeight: 23 },
  dayMonth: { color: Colors.textSecondary, fontFamily: Font.bodyExtraBold, fontSize: 9, letterSpacing: 1 },
  dayLabel: { color: Colors.chrome, fontFamily: Font.bodyExtraBold, fontSize: 15 },
  empty: { alignItems: 'center', gap: 14, marginTop: 80, paddingHorizontal: 30 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: Colors.gold, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 14, textAlign: 'center' },
});
