import { ImagePreviewModal } from '@/components/ImagePreviewModel';
import { CodeRow, StatusBadge, formatTime, shareCoupon } from '@/components/coupons/CouponTicket';
import { FlowHeader, OrbitBackground } from '@/components/orbit';
import GreenButton from '@/components/ui/GreenButton';
import { CardShadow, Colors } from '@/constants/colors';
import { Font } from '@/constants/fonts';
import type { Coupon } from '@/data_api/models/coupon.types';
import { DiscussionType } from '@/data_api/models/discussion.types';
import { UserRole } from '@/data_api/models/user.types';
import { couponService } from '@/data_api/services/couponService';
import { discussionService } from '@/data_api/services/discussionService';
import { useAuth } from '@/hooks/useAuth';
import { router, useLocalSearchParams } from 'expo-router';
import { Maximize2, Share2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** One coupon (opened from the home, the list, a notification or its push): big screenshot, codes, share, deposit. */
export default function CouponDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [missing, setMissing] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [opening, setOpening] = useState(false);
  const isAdmin = user?.role === UserRole.ADMIN;

  useEffect(() => {
    if (!id) return;
    setMissing(false);
    couponService.get(String(id)).then(setCoupon).catch(() => setMissing(true));
  }, [id]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/coupons' as any));

  // Same deposit flow as the home: the client's "Dépôt / Retrait" discussion.
  const deposit = async () => {
    if (!user?.trackingId) return;
    setOpening(true);
    try {
      const discussions = await discussionService.getByUserId(user.trackingId);
      const depotRetrait = discussions.find((d) => d.type === DiscussionType.DEPOT_RETRAIT);
      if (depotRetrait) {
        router.push({ pathname: '/user_chats/deposit-withdrawal', params: { id: depotRetrait.trackingId, initialMode: 'deposit' } });
      } else {
        router.replace('/(tabs)/home');
      }
    } catch {
      router.replace('/(tabs)/home');
    } finally {
      setOpening(false);
    }
  };

  return (
    <OrbitBackground orbits={false}>
      <FlowHeader
        title={coupon ? `Coupon n°${coupon.number}` : 'Coupon du jour'}
        subtitle={coupon ? `${formatTime(coupon.createdAt)}${coupon.note ? ` · ${coupon.note}` : ''}` : undefined}
        onBack={back}
        top={insets.top}
        right={coupon?.odds ? (
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={s.oddsLabel}>COTE</Text>
            <Text style={s.odds}>{coupon.odds}</Text>
          </View>
        ) : undefined}
      />
      {!coupon ? (
        missing
          ? <Text style={s.missing}>Ce coupon n’existe plus.</Text>
          : <ActivityIndicator color={Colors.goldText} style={{ marginTop: 60 }} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
          <TouchableOpacity activeOpacity={0.9} style={s.shot} onPress={() => setZoom(true)} accessibilityRole="imagebutton" accessibilityLabel="Agrandir la capture">
            <Image source={{ uri: coupon.imageUrl }} style={StyleSheet.absoluteFill} resizeMode="contain" />
            <View style={{ position: 'absolute', left: 12, top: 12 }}><StatusBadge status={coupon.status} /></View>
            <View style={s.zoom}><Maximize2 color={Colors.pureWhite} size={13} /><Text style={s.zoomText}>Agrandir</Text></View>
          </TouchableOpacity>
          <View style={s.sheet}>
            <Text style={s.hint}>Touchez un code pour le copier</Text>
            {coupon.codes.map((c) => <CodeRow key={c.bookmaker} {...c} size="l" />)}
            <View style={s.actions}>
              {!isAdmin && <GreenButton title="Faire un dépôt" onPress={() => void deposit()} loading={opening} />}
              <TouchableOpacity style={s.secondary} onPress={() => void shareCoupon(coupon)} activeOpacity={0.85} accessibilityRole="button">
                <Share2 color={Colors.chrome} size={17} />
                <Text style={s.secondaryText}>Partager sur les réseaux</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      )}
      <ImagePreviewModal uri={zoom && coupon ? coupon.imageUrl : null} onClose={() => setZoom(false)} />
    </OrbitBackground>
  );
}

const s = StyleSheet.create({
  oddsLabel: { color: Colors.textSecondary, fontFamily: Font.bodyExtraBold, fontSize: 9, letterSpacing: 1.2 },
  odds: { color: Colors.goldText, fontFamily: Font.title, fontSize: 26, lineHeight: 30 },
  missing: { color: Colors.textSecondary, fontFamily: Font.body, textAlign: 'center', marginTop: 60 },
  shot: { marginHorizontal: 16, height: 460, borderRadius: 22, overflow: 'hidden', backgroundColor: Colors.night, borderWidth: 1, borderColor: Colors.border },
  zoom: { position: 'absolute', right: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 5, height: 30, paddingHorizontal: 10, borderRadius: 15, backgroundColor: 'rgba(6,11,30,0.72)' },
  zoomText: { color: Colors.pureWhite, fontFamily: Font.bodyBold, fontSize: 12 },
  sheet: { marginTop: 16, marginHorizontal: 16, padding: 16, borderRadius: 24, backgroundColor: Colors.surface, borderWidth: 1, borderColor: 'rgba(255,194,51,0.32)', gap: 12, ...CardShadow },
  hint: { color: Colors.textSecondary, fontFamily: Font.bodySemiBold, fontSize: 12 },
  actions: { gap: 10, marginTop: 4 },
  secondary: { flexDirection: 'row', gap: 8, height: 52, borderRadius: 18, borderWidth: 1.5, borderColor: Colors.blueLight, backgroundColor: Colors.navy, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: Colors.chrome, fontFamily: Font.bodyBold, fontSize: 14 },
});
