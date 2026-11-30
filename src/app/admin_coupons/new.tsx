import { shareCoupon } from '@/components/coupons/CouponTicket';
import { webSidebarStyles } from '@/components/webSidebarStyles';
import { Colors, pick } from '@/constants/colors';
import { Font } from '@/constants/fonts';
import { getApiErrorMessage } from '@/data_api/lib/logger';
import type { Bookmaker } from '@/data_api/models/bookmaker.types';
import { bookmakerService } from '@/data_api/services/bookmakerService';
import { couponService } from '@/data_api/services/couponService';
import { resolveFileUrl } from '@/hooks/useFileUrl';
import { useWideWeb } from '@/hooks/useWideWeb';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Bell, ChevronLeft, ImagePlus, Ticket } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : {};

/** Admin: publish a coupon (screenshot, a code per bookmaker, odds, note) and notify every client. */
export default function NewCouponScreen() {
  const insets = useSafeAreaInsets();
  const wide = useWideWeb();
  const [bookmakers, setBookmakers] = useState<Bookmaker[]>([]);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [localUri, setLocalUri] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [odds, setOdds] = useState('');
  const [note, setNote] = useState('');
  const [notify, setNotify] = useState(true);
  const [saving, setSaving] = useState<'publish' | 'share' | null>(null);

  useEffect(() => {
    bookmakerService.getAll().then(setBookmakers).catch(() => setBookmakers([]));
  }, []);

  const pickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      setLocalUri(asset.uri);
      setImageUrl(null);
      setUploading(true);
      setImageUrl(await couponService.uploadImage({ uri: asset.uri, name: asset.fileName || 'coupon.jpg', type: asset.mimeType || 'image/jpeg' }));
    } catch (error) {
      setLocalUri(null);
      Toast.show({ type: 'error', text1: 'Capture non envoyée', text2: getApiErrorMessage(error) });
    } finally {
      setUploading(false);
    }
  };

  const filled = Object.entries(codes).filter(([, code]) => code.trim()).map(([bookmaker, code]) => ({ bookmaker, code: code.trim() }));
  const problem = !imageUrl ? (uploading ? 'Envoi de la capture…' : 'Ajoutez la capture du coupon.') : !filled.length ? 'Indiquez au moins un code.' : null;

  const publish = async (andShare: boolean) => {
    if (problem || !imageUrl) return;
    setSaving(andShare ? 'share' : 'publish');
    try {
      const { coupon, notified } = await couponService.create({
        imageUrl, codes: filled, odds: odds.trim() || undefined, note: note.trim() || undefined, notify,
      });
      Toast.show({
        type: 'success',
        text1: `Coupon n°${coupon.number} publié`,
        text2: notified ? `${notified.storedCount ?? 0} client(s) prévenu(s)` : 'Sans notification',
      });
      if (andShare) await shareCoupon(coupon);
      router.back();
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Coupon refusé', text2: getApiErrorMessage(error) });
    } finally {
      setSaving(null);
    }
  };

  return (
    <KeyboardAvoidingView style={s.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.header, { paddingTop: Math.max(insets.top, 20) + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={s.backButton} accessibilityLabel="Retour">
          <ChevronLeft color={Colors.white} size={24} />
        </TouchableOpacity>
        <View style={s.headerIcon}><Ticket color={Colors.admin} size={18} /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle}>Publier un coupon</Text>
          <Text style={s.headerSubtitle}>Capture, codes et notification aux clients</Text>
        </View>
      </View>
      <ScrollView
        contentContainerStyle={[{ padding: 20, paddingBottom: insets.bottom + 32, gap: 14 }, wide && webSidebarStyles.readable]}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity style={s.picker} onPress={() => void pickImage()} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel="Ajouter la capture du coupon">
          {localUri ? (
            <>
              <Image source={{ uri: localUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              {uploading && <View style={s.uploading}><ActivityIndicator color={Colors.admin} /></View>}
              <View style={s.change}><Text style={s.changeText}>Changer</Text></View>
            </>
          ) : (
            <>
              <View style={s.pickerIcon}><ImagePlus color={Colors.admin} size={26} /></View>
              <Text style={s.pickerTitle}>Ajouter la capture du coupon</Text>
              <Text style={s.pickerSub}>Elle s’affichera en grand chez les clients</Text>
            </>
          )}
        </TouchableOpacity>

        <Text style={s.label}>Codes du coupon (au moins un)</Text>
        {bookmakers.map((b) => {
          const logo = resolveFileUrl('bookmakers', b.imageUrl);
          return (
            <View key={b.code} style={s.codeRow}>
              <View style={s.logo}>
                {logo
                  ? <Image source={{ uri: logo }} style={StyleSheet.absoluteFill} resizeMode="contain" />
                  : <Text style={s.logoText} numberOfLines={1}>{b.nom}</Text>}
              </View>
              <TextInput
                style={[s.codeInput, noOutline]}
                value={codes[b.code] ?? ''}
                onChangeText={(t) => setCodes((c) => ({ ...c, [b.code]: t.toUpperCase().replace(/\s+/g, '') }))}
                placeholder={`Code ${b.nom}`}
                placeholderTextColor={Colors.textSecondary}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={30}
                accessibilityLabel={`Code ${b.nom}`}
              />
            </View>
          );
        })}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={s.label}>Cote (facultatif)</Text>
            <TextInput style={[s.input, noOutline]} value={odds} onChangeText={setOdds} placeholder="7,04" placeholderTextColor={Colors.textSecondary} keyboardType="decimal-pad" maxLength={12} />
          </View>
          <View style={{ flex: 1.4, gap: 6 }}>
            <Text style={s.label}>Petite note (facultatif)</Text>
            <TextInput style={[s.input, noOutline]} value={note} onChangeText={setNote} placeholder="Combiné 6 matchs" placeholderTextColor={Colors.textSecondary} maxLength={120} />
          </View>
        </View>

        <View style={s.notify}>
          <Bell color={Colors.admin} size={20} />
          <View style={{ flex: 1 }}>
            <Text style={s.notifyTitle}>Prévenir tous les clients</Text>
            <Text style={s.notifySub}>Notification « Nouveau coupon du jour » sur leur téléphone et dans l’application</Text>
          </View>
          <Switch value={notify} onValueChange={setNotify} trackColor={{ false: pick('#2A3A3F', '#C9D6D9'), true: Colors.admin }} thumbColor={Colors.pureWhite} accessibilityLabel="Prévenir tous les clients" />
        </View>

        {!!problem && <Text style={s.problem}>{problem}</Text>}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TouchableOpacity style={[s.secondary, (!!problem || !!saving) && { opacity: 0.45 }]} disabled={!!problem || !!saving} onPress={() => void publish(true)} activeOpacity={0.85}>
            {saving === 'share' ? <ActivityIndicator color={Colors.white} /> : <Text style={s.secondaryText}>Publier et partager</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={[s.primary, (!!problem || !!saving) && { opacity: 0.45 }]} disabled={!!problem || !!saving} onPress={() => void publish(false)} activeOpacity={0.85}>
            {saving === 'publish' ? <ActivityIndicator color={Colors.adminBg} /> : <Text style={s.primaryText}>Publier le coupon</Text>}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.adminBg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 16, paddingHorizontal: 16, backgroundColor: Colors.adminSurface, borderBottomWidth: 1, borderBottomColor: Colors.adminBorder },
  backButton: { padding: 3 },
  headerIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: 'rgba(25,211,197,0.12)' },
  headerTitle: { fontFamily: Font.bodyExtraBold, color: Colors.white, fontSize: 16 },
  headerSubtitle: { fontFamily: Font.body, color: Colors.textSecondary, fontSize: 11, marginTop: 2 },
  picker: { height: 220, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(25,211,197,0.45)', backgroundColor: 'rgba(25,211,197,0.05)', alignItems: 'center', justifyContent: 'center', gap: 10, overflow: 'hidden' },
  pickerIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(25,211,197,0.14)', alignItems: 'center', justifyContent: 'center' },
  pickerTitle: { color: Colors.white, fontFamily: Font.bodyExtraBold, fontSize: 15 },
  pickerSub: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 12 },
  uploading: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' },
  change: { position: 'absolute', right: 10, bottom: 10, height: 30, paddingHorizontal: 12, borderRadius: 15, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center' },
  changeText: { color: Colors.pureWhite, fontFamily: Font.bodyExtraBold, fontSize: 12 },
  label: { color: Colors.textSecondary, fontFamily: Font.bodyBold, fontSize: 12 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 14, backgroundColor: Colors.adminCard, borderWidth: 1, borderColor: Colors.adminBorder },
  logo: { width: 76, height: 38, borderRadius: 8, overflow: 'hidden', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  logoText: { color: '#0D1838', fontFamily: Font.title, fontSize: 12, paddingHorizontal: 4 },
  codeInput: { flex: 1, minWidth: 0, height: 42, borderRadius: 10, borderWidth: 1, borderColor: Colors.adminBorder, backgroundColor: Colors.adminSurface, color: Colors.white, fontFamily: Font.bodyExtraBold, fontSize: 16, letterSpacing: 2, paddingHorizontal: 12 },
  input: { height: 44, borderRadius: 12, borderWidth: 1, borderColor: Colors.adminBorder, backgroundColor: Colors.adminCard, color: Colors.white, fontFamily: Font.bodyBold, fontSize: 14, paddingHorizontal: 12 },
  notify: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, backgroundColor: Colors.adminCard, borderWidth: 1, borderColor: Colors.adminBorder },
  notifyTitle: { color: Colors.white, fontFamily: Font.bodyBold, fontSize: 14 },
  notifySub: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 11 },
  problem: { color: pick('#FFB020', '#C27800'), fontFamily: Font.bodySemiBold, fontSize: 13 },
  secondary: { height: 54, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: Colors.adminBorder, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: Colors.white, fontFamily: Font.bodyExtraBold, fontSize: 14 },
  primary: { flex: 1, height: 54, borderRadius: 14, backgroundColor: Colors.admin, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: Colors.adminBg, fontFamily: Font.bodyExtraBold, fontSize: 15 },
});
