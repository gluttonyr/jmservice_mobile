import { CardShadow, Colors } from '@/constants/colors';
import { Font } from '@/constants/fonts';
import type { Coupon } from '@/data_api/models/coupon.types';
import { couponService } from '@/data_api/services/couponService';
import { socketService } from '@/data_api/services/socketService';
import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Ticket } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { CouponTicket, formatTime } from './CouponTicket';

/**
 * "Coupons du jour" on the client home: today's tickets, or the last ones when none yet. Live (socket).
 * Always shown: with no coupon published, a card that opens the (empty) coupons page.
 */
export function CouponsHomeSection() {
  const [items, setItems] = useState<Coupon[]>([]);
  const [today, setToday] = useState(true);
  const [loaded, setLoaded] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    const load = () => couponService.home()
      .then((data) => { if (active) { setItems(data.items); setToday(data.today); } })
      .catch(() => {})
      .finally(() => { if (active) setLoaded(true); });
    void load();
    const socket = socketService.getSocket();
    socket?.on('couponsChanged', load);
    return () => { active = false; socket?.off('couponsChanged', load); };
  }, []));

  if (!loaded) return null;
  const empty = !items.length;
  const open = (c: Coupon) => router.push({ pathname: '/coupons/[id]', params: { id: c.id } } as any);

  return (
    <View style={s.section}>
      <View style={s.header}>
        <View style={s.icon}><Ticket color={Colors.onGold} size={18} /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>COUPONS DU JOUR</Text>
          <Text style={s.sub}>
            {empty
              ? 'Les pronostics de JM Services'
              : today ? `${items.length} aujourd’hui · mis à jour à ${formatTime(items[0].createdAt)}` : 'Les derniers coupons publiés'}
          </Text>
        </View>
        <TouchableOpacity style={s.all} onPress={() => router.push('/coupons' as any)} accessibilityRole="button">
          <Text style={s.allText}>Tout voir</Text>
        </TouchableOpacity>
      </View>
      {empty ? (
        <TouchableOpacity style={s.emptyCard} onPress={() => router.push('/coupons' as any)} activeOpacity={0.85} accessibilityRole="button">
          <View style={s.emptyIcon}><Ticket color={Colors.goldText} size={22} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.emptyTitle}>Aucun coupon pour l’instant</Text>
            <Text style={s.emptySub}>Les coupons du jour apparaîtront ici dès leur publication.</Text>
          </View>
          <ChevronRight color={Colors.goldText} size={20} />
        </TouchableOpacity>
      ) : (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 12, paddingBottom: 6 }}
        snapToInterval={302}
        decelerationRate="fast"
      >
        {items.map((c) => <CouponTicket key={c.id} coupon={c} compact onOpen={() => open(c)} />)}
      </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  section: { marginBottom: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, marginBottom: 12 },
  icon: { width: 36, height: 36, borderRadius: 12, backgroundColor: Colors.gold, alignItems: 'center', justifyContent: 'center' },
  title: { color: Colors.chrome, fontFamily: Font.title, fontSize: 20 },
  sub: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 12 },
  all: { height: 34, paddingHorizontal: 12, borderRadius: 17, borderWidth: 1, borderColor: 'rgba(255,194,51,0.45)', justifyContent: 'center' },
  emptyCard: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 20, padding: 16, borderRadius: 20, backgroundColor: Colors.surface, borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(255,194,51,0.45)', ...CardShadow },
  emptyIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,194,51,0.14)', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: Colors.chrome, fontFamily: Font.bodyBold, fontSize: 15 },
  emptySub: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 12, marginTop: 2 },
  allText: { color: Colors.goldText, fontFamily: Font.bodyBold, fontSize: 12 },
});
