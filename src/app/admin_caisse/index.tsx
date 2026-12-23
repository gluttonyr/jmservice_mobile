import { webSidebarStyles } from '@/components/webSidebarStyles';
import { Colors, pick } from '@/constants/colors';
import { Font } from '@/constants/fonts';
import type { Bookmaker } from '@/data_api/models/bookmaker.types';
import type { Operateur } from '@/data_api/models/operateur.types';
import { bookmakerService } from '@/data_api/services/bookmakerService';
import { operateurService } from '@/data_api/services/operateurService';
import { useFileUrl } from '@/hooks/useFileUrl';
import { useWideWeb } from '@/hooks/useWideWeb';
import { router, useFocusEffect } from 'expo-router';
import { ChevronLeft, SlidersHorizontal } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, RefreshControl, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function Logo({ folder, imageUrl, nom }: { folder: string; imageUrl?: string | null; nom: string }) {
  const uri = useFileUrl(folder, imageUrl);
  if (!uri) return <Text style={s.logoText} numberOfLines={1}>{nom.slice(0, 6)}</Text>;
  return <Image source={{ uri }} style={s.logoImage} resizeMode="contain" />;
}

type Flow = 'depotActif' | 'retraitActif';
type Row = { key: string; kind: 'operateur' | 'bookmaker'; nom: string; imageUrl?: string | null; depot: boolean; retrait: boolean; note?: string };

const toRows = (operators: Operateur[], bookmakers: Bookmaker[]) => ({
  operators: operators.map<Row>((o) => ({
    key: o.trackingId,
    kind: 'operateur',
    nom: o.nom,
    imageUrl: o.imageUrl,
    depot: o.depotActif !== false,
    retrait: o.retraitActif !== false,
    note: o.active ? undefined : 'Masqué aux clients',
  })),
  bookmakers: bookmakers.map<Row>((b) => ({
    key: b.trackingId,
    kind: 'bookmaker',
    nom: b.nom,
    imageUrl: b.imageUrl,
    depot: b.depotActif !== false,
    retrait: b.retraitActif !== false,
    // A bookmaker without its cash desk API cannot be opened: its switches would change nothing.
    note: !b.disponible ? 'Bientôt : pas encore relié' : undefined,
  })),
});

/**
 * Admin: opens or closes deposits and withdrawals for each operator (Mixx by Yas, Flooz…) and each
 * bookmaker (1XBET, 1WIN…). The general switches of the dashboard still close everything at once.
 */
export default function AdminCaisseScreen() {
  const insets = useSafeAreaInsets();
  const wide = useWideWeb();
  const [rows, setRows] = useState<{ operators: Row[]; bookmakers: Row[] } | null>(null);
  const [error, setError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [operators, bookmakers] = await Promise.all([operateurService.getAllForAdmin(), bookmakerService.getAllForAdmin()]);
      setRows(toRows(operators, bookmakers));
      setError(false);
    } catch {
      setError(true);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const toggle = (row: Row, flow: Flow, open: boolean) => {
    const what = flow === 'depotActif' ? 'les dépôts' : 'les retraits';
    const apply = async () => {
      const id = `${row.key}:${flow}`;
      setSaving(id);
      try {
        if (row.kind === 'operateur') await operateurService.update(row.key, { [flow]: open });
        else await bookmakerService.update(row.key, { [flow]: open });
        await load();
      } catch {
        Alert.alert('Erreur', `Impossible de modifier ${what} ${row.nom}. Réessayez.`);
      } finally {
        setSaving(null);
      }
    };
    Alert.alert(
      `${open ? 'Ouvrir' : 'Fermer'} ${what} ${row.nom} ?`,
      open
        ? `Les clients pourront de nouveau choisir ${row.nom} pour ${flow === 'depotActif' ? 'leurs dépôts' : 'leurs retraits'}.`
        : `${row.nom} sera affiché « Fermé » et refusé pour ${flow === 'depotActif' ? 'les nouveaux dépôts' : 'les nouveaux retraits'}. Les opérations déjà commencées continuent.`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: open ? 'Ouvrir' : 'Fermer', style: open ? 'default' : 'destructive', onPress: () => { void apply(); } },
      ],
    );
  };

  const renderRow = (row: Row, index: number) => {
    const locked = row.kind === 'bookmaker' && !!row.note;
    return (
      <View key={row.key} style={[s.row, index > 0 && s.rowBorder]}>
        <View style={s.rowHead}>
          <View style={s.logo}>
            <Logo folder={row.kind === 'bookmaker' ? 'bookmakers' : 'operateurs'} imageUrl={row.imageUrl} nom={row.nom} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.rowTitle} numberOfLines={1}>{row.nom}</Text>
            {!!row.note && <Text style={s.rowNote}>{row.note}</Text>}
          </View>
        </View>
        {!locked && (
          <View style={s.switches}>
            {([['depotActif', 'Dépôts', row.depot], ['retraitActif', 'Retraits', row.retrait]] as const).map(([flow, label, open]) => (
              <View key={flow} style={s.switchBox}>
                <View style={{ flex: 1 }}>
                  <Text style={s.switchLabel}>{label}</Text>
                  <Text style={[s.switchState, { color: open ? Colors.success : Colors.error }]}>{open ? 'Ouverts' : 'Fermés'}</Text>
                </View>
                {saving === `${row.key}:${flow}` ? (
                  <ActivityIndicator color={Colors.admin} />
                ) : (
                  <Switch
                    value={open}
                    onValueChange={(value) => toggle(row, flow, value)}
                    disabled={saving !== null}
                    trackColor={{ false: 'rgba(255,107,107,0.45)', true: 'rgba(25,211,197,0.55)' }}
                    thumbColor={open ? Colors.admin : pick('#E8EDF7', '#16215A')}
                    accessibilityLabel={`${label} ${row.nom} ${open ? 'ouverts' : 'fermés'}`}
                  />
                )}
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={s.container}>
      <View style={[s.header, { paddingTop: Math.max(insets.top, 20) + 12 }]}>
        <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/(admin)/admin-home' as any))} style={s.backButton} accessibilityLabel="Retour">
          <ChevronLeft color={Colors.white} size={24} />
        </TouchableOpacity>
        <View style={s.headerIcon}><SlidersHorizontal color={Colors.admin} size={18} /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle}>Opérateurs et bookmakers</Text>
          <Text style={s.headerSubtitle}>Ouvrir ou fermer les dépôts et les retraits</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[{ padding: 20, paddingBottom: insets.bottom + 40, gap: 14 }, wide && webSidebarStyles.readable]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={Colors.admin} />}
      >
        {!rows && !error && <ActivityIndicator color={Colors.admin} style={{ marginTop: 40 }} />}
        {error && !rows && (
          <View style={s.card}>
            <Text style={s.rowNote}>Impossible de charger la liste. Vérifiez la connexion.</Text>
            <TouchableOpacity style={s.retry} onPress={() => { void load(); }}><Text style={s.retryText}>Réessayer</Text></TouchableOpacity>
          </View>
        )}
        {rows && (
          <>
            <Text style={s.sectionTitle}>OPÉRATEURS</Text>
            <View style={s.card}>
              {rows.operators.length ? rows.operators.map(renderRow) : <Text style={s.rowNote}>Aucun opérateur.</Text>}
            </View>
            <Text style={s.sectionTitle}>BOOKMAKERS</Text>
            <View style={s.card}>
              {rows.bookmakers.length ? rows.bookmakers.map(renderRow) : <Text style={s.rowNote}>Aucun bookmaker.</Text>}
            </View>
            <Text style={s.hint}>
              Un opérateur ou un bookmaker fermé reste affiché aux clients avec la mention « Fermé » et ne peut plus être choisi.
              Les interrupteurs « Ouverture de la caisse » du tableau de bord ferment tout d’un coup et passent avant ceux-ci.
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.adminBg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 16, paddingHorizontal: 16, backgroundColor: Colors.adminSurface, borderBottomWidth: 1, borderBottomColor: Colors.adminBorder },
  backButton: { padding: 3 },
  headerIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: 'rgba(25,211,197,0.12)' },
  headerTitle: { fontFamily: Font.bodyExtraBold, color: Colors.white, fontSize: 16 },
  headerSubtitle: { fontFamily: Font.body, color: Colors.textSecondary, fontSize: 11, marginTop: 2 },
  sectionTitle: { fontFamily: Font.bodyExtraBold, color: Colors.textSecondary, fontSize: 12, letterSpacing: 1.2, marginTop: 6 },
  card: { backgroundColor: Colors.adminCard, borderRadius: 22, borderWidth: 1, borderColor: Colors.adminBorder, paddingHorizontal: 16, paddingVertical: 6 },
  row: { paddingVertical: 12, gap: 10 },
  rowBorder: { borderTopWidth: 1, borderTopColor: Colors.adminBorder },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 40, height: 40, borderRadius: 12, overflow: 'hidden', backgroundColor: Colors.adminSurface, alignItems: 'center', justifyContent: 'center' },
  logoImage: { width: 40, height: 40 },
  logoText: { fontFamily: Font.bodyExtraBold, color: Colors.admin, fontSize: 9 },
  rowTitle: { fontFamily: Font.bodyBold, color: Colors.white, fontSize: 15 },
  rowNote: { fontFamily: Font.body, color: Colors.textSecondary, fontSize: 12, marginTop: 2 },
  switches: { flexDirection: 'row', gap: 10 },
  switchBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, backgroundColor: Colors.adminSurface, borderWidth: 1, borderColor: Colors.adminBorder },
  switchLabel: { fontFamily: Font.bodyBold, color: Colors.white, fontSize: 13 },
  switchState: { fontFamily: Font.body, fontSize: 11, marginTop: 1 },
  hint: { fontFamily: Font.body, color: Colors.textSecondary, fontSize: 12, lineHeight: 17 },
  retry: { alignSelf: 'flex-start', marginVertical: 10, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: Colors.admin },
  retryText: { fontFamily: Font.bodyBold, color: Colors.adminBg, fontSize: 13 },
});
