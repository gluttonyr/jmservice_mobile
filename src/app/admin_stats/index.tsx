import { webSidebarStyles } from '@/components/webSidebarStyles';
import { Colors, pick } from '@/constants/colors';
import { Font } from '@/constants/fonts';
import { getApiErrorMessage } from '@/data_api/lib/logger';
import type { StatsSplit, TransactionStats } from '@/data_api/models/stats.types';
import { statsService } from '@/data_api/services/statsService';
import { useWideWeb } from '@/hooks/useWideWeb';
import { router, useFocusEffect } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight, BarChart3, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Days are Lomé days (GMT = UTC): the same days as the server.
const DAY = 86_400_000;
const toDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const dayMs = (day: string) => Date.parse(`${day}T00:00:00Z`);
const todayDay = () => toDay(Date.now());
const addDays = (day: string, n: number) => toDay(dayMs(day) + n * DAY);

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const formatFcfa = (n: number) => `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} F`;
const formatDay = (day: string, year = false) => {
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]}${year ? ` ${y}` : ''}`;
};

type Preset = 'today' | 'yesterday' | 'week' | 'month' | 'custom';
const PRESETS: { key: Exclude<Preset, 'custom'>; label: string }[] = [
  { key: 'today', label: "Aujourd'hui" },
  { key: 'yesterday', label: 'Hier' },
  { key: 'week', label: '7 jours' },
  { key: 'month', label: 'Ce mois' },
];

function presetRange(p: Exclude<Preset, 'custom'>): [string, string] {
  const t = todayDay();
  if (p === 'yesterday') return [addDays(t, -1), addDays(t, -1)];
  if (p === 'week') return [addDays(t, -6), t];
  if (p === 'month') return [`${t.slice(0, 8)}01`, t];
  return [t, t];
}

/** Admin: validated deposits and withdrawals of a day or of a period, with the daily chart and the split. */
export default function AdminStatsScreen() {
  const insets = useSafeAreaInsets();
  const wide = useWideWeb();
  const [preset, setPreset] = useState<Preset>('today');
  const [range, setRange] = useState<[string, string]>(() => presetRange('today'));
  const [data, setData] = useState<TransactionStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [picking, setPicking] = useState<'du' | 'au' | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setData(await statsService.getTransactionStats(range[0], range[1]));
    } catch (e) {
      setError(getApiErrorMessage(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [range]);

  useEffect(() => { setLoading(true); void load(); }, [load]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const choosePreset = (p: Exclude<Preset, 'custom'>) => { setPreset(p); setRange(presetRange(p)); };
  const pickDay = (day: string) => {
    setPreset('custom');
    setRange(([du, au]) => (picking === 'du' ? [day, day > au ? day : au] : [day < du ? day : du, day]));
    setPicking(null);
  };

  const single = range[0] === range[1];
  const periodLabel = single
    ? (range[0] === todayDay() ? "Aujourd'hui" : formatDay(range[0], true))
    : `Du ${formatDay(range[0])} au ${formatDay(range[1], true)}`;

  return (
    <View style={s.container}>
      <View style={[s.header, { paddingTop: Math.max(insets.top, 20) + 12 }]}>
        <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/(admin)/admin-home' as any))} style={s.backButton} accessibilityLabel="Retour">
          <ChevronLeft color={Colors.white} size={24} />
        </TouchableOpacity>
        <View style={s.headerIcon}><BarChart3 color={Colors.admin} size={18} /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle}>Statistiques</Text>
          <Text style={s.headerSubtitle}>Dépôts et retraits validés</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[{ padding: 20, paddingBottom: insets.bottom + 40, gap: 14 }, wide && webSidebarStyles.readable]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(); }} tintColor={Colors.admin} />}
      >
        {/* Period */}
        <View style={s.presets}>
          {PRESETS.map((p) => (
            <TouchableOpacity key={p.key} style={[s.preset, preset === p.key && s.presetActive]} onPress={() => choosePreset(p.key)} accessibilityRole="button">
              <Text style={[s.presetText, preset === p.key && s.presetTextActive]}>{p.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={s.dates}>
          <DateButton label="Du" day={range[0]} active={preset === 'custom'} onPress={() => setPicking('du')} />
          <DateButton label="Au" day={range[1]} active={preset === 'custom'} onPress={() => setPicking('au')} />
        </View>

        {loading && !data ? <ActivityIndicator color={Colors.admin} style={{ marginTop: 40 }} /> : error && !data ? (
          <View style={s.errorBox}>
            <Text style={s.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => { setLoading(true); void load(); }} style={s.retry}><Text style={s.retryText}>Réessayer</Text></TouchableOpacity>
          </View>
        ) : data && (
          <View style={{ gap: 14, opacity: loading ? 0.5 : 1 }}>
            <Text style={s.period}>{periodLabel}</Text>

            <View style={s.totals}>
              <TotalCard kind="depot" total={data.depots} />
              <TotalCard kind="retrait" total={data.retraits} />
            </View>

            <View style={s.balance}>
              <View style={{ flex: 1 }}>
                <Text style={s.balanceLabel}>Solde (dépôts − retraits)</Text>
                <Text style={[s.balanceValue, { color: data.solde < 0 ? '#FF9F6B' : Colors.admin }]}>
                  {data.solde > 0 ? '+' : data.solde < 0 ? '−' : ''}{formatFcfa(Math.abs(data.solde))}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.balanceLabel}>Opérations validées</Text>
                <Text style={s.balanceCount}>{data.depots.nombre + data.retraits.nombre}</Text>
              </View>
            </View>

            <View style={s.others}>
              <Other value={data.autres.enCours} label="en cours" color={Colors.goldText} />
              <Other value={data.autres.rejetees} label={data.autres.rejetees > 1 ? 'rejetées' : 'rejetée'} color={pick('#FF8FCB', '#B8357C')} />
              <Other value={data.autres.annulees} label={data.autres.annulees > 1 ? 'annulées' : 'annulée'} color={Colors.textSecondary} />
            </View>

            {!single && <DailyChart days={data.parJour} />}

            <Split title="PAR OPÉRATEUR" rows={data.parOperateur} />
            <Split title="PAR BOOKMAKER" rows={data.parBookmaker} />
          </View>
        )}
      </ScrollView>

      <CalendarModal
        visible={picking !== null}
        title={picking === 'du' ? 'Date de début' : 'Date de fin'}
        selected={picking === 'au' ? range[1] : range[0]}
        onPick={pickDay}
        onClose={() => setPicking(null)}
      />
    </View>
  );
}

function DateButton({ label, day, active, onPress }: { label: string; day: string; active: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity style={[s.dateButton, active && s.dateButtonActive]} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label} ${formatDay(day, true)}`}>
      <CalendarDays color={Colors.admin} size={16} />
      <View>
        <Text style={s.dateLabel}>{label}</Text>
        <Text style={s.dateValue}>{formatDay(day, true)}</Text>
      </View>
    </TouchableOpacity>
  );
}

function TotalCard({ kind, total }: { kind: 'depot' | 'retrait'; total: { montant: number; nombre: number } }) {
  const depot = kind === 'depot';
  const color = depot ? Colors.goldText : pick('#FF9F6B', '#C2551F');
  const Icon = depot ? ArrowDownLeft : ArrowUpRight;
  return (
    <View style={[s.totalCard, { borderColor: depot ? 'rgba(255,194,51,0.35)' : 'rgba(255,140,80,0.35)' }]}>
      <View style={[s.totalIcon, { backgroundColor: depot ? 'rgba(255,194,51,0.14)' : 'rgba(255,140,80,0.14)' }]}>
        <Icon color={color} size={18} />
      </View>
      <Text style={s.totalLabel}>{depot ? 'Dépôts' : 'Retraits'}</Text>
      <Text style={[s.totalValue, { color }]} numberOfLines={1}>{formatFcfa(total.montant)}</Text>
      <Text style={s.totalCount}>{total.nombre} {total.nombre > 1 ? 'opérations' : 'opération'}</Text>
    </View>
  );
}

function Other({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <View style={s.other}>
      <Text style={[s.otherValue, { color }]}>{value}</Text>
      <Text style={s.otherLabel}>{label}</Text>
    </View>
  );
}

function DailyChart({ days }: { days: TransactionStats['parJour'] }) {
  const max = Math.max(1, ...days.map((d) => Math.max(d.depots, d.retraits)));
  const H = 130;
  const barW = days.length > 31 ? 5 : days.length > 14 ? 7 : 12;
  const label = (i: number) => days.length <= 7 || i === 0 || i === days.length - 1 || (days.length <= 31 && i % 7 === 0);
  return (
    <View style={s.card}>
      <View style={s.cardHeader}>
        <Text style={s.cardTitle}>JOUR PAR JOUR</Text>
        <View style={s.legend}>
          <View style={[s.legendDot, { backgroundColor: Colors.gold }]} /><Text style={s.legendText}>Dépôts</Text>
          <View style={[s.legendDot, { backgroundColor: '#FF9F6B', marginLeft: 8 }]} /><Text style={s.legendText}>Retraits</Text>
        </View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', gap: 6 }}>
        {days.map((d, i) => (
          <View key={d.jour} style={{ alignItems: 'center' }}>
            <View style={{ height: H, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
              <View style={{ width: barW, height: Math.max(d.depots ? 3 : 0, (d.depots / max) * H), borderRadius: 3, backgroundColor: Colors.gold }} />
              <View style={{ width: barW, height: Math.max(d.retraits ? 3 : 0, (d.retraits / max) * H), borderRadius: 3, backgroundColor: '#FF9F6B' }} />
            </View>
            <Text style={s.barLabel}>{label(i) ? formatDay(d.jour).replace(/ .*$/, '') : ' '}</Text>
          </View>
        ))}
      </ScrollView>
      <Text style={s.chartHint}>Le plus haut : {formatFcfa(max)}</Text>
    </View>
  );
}

function Split({ title, rows }: { title: string; rows: StatsSplit[] }) {
  return (
    <View style={s.card}>
      <Text style={[s.cardTitle, { marginBottom: 10 }]}>{title}</Text>
      {!rows.length ? <Text style={s.emptyText}>Aucune opération validée</Text> : rows.map((r, i) => (
        <View key={r.nom} style={[s.splitRow, i > 0 && s.splitBorder]}>
          <View style={{ flex: 1 }}>
            <Text style={s.splitName}>{r.nom}</Text>
            <Text style={s.splitCount}>{r.nombre} {r.nombre > 1 ? 'opérations' : 'opération'}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[s.splitAmount, { color: Colors.goldText }]}>↓ {formatFcfa(r.depots)}</Text>
            <Text style={[s.splitAmount, { color: pick('#FF9F6B', '#C2551F') }]}>↑ {formatFcfa(r.retraits)}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function CalendarModal({ visible, title, selected, onPick, onClose }: {
  visible: boolean; title: string; selected: string; onPick: (day: string) => void; onClose: () => void;
}) {
  const [month, setMonth] = useState(selected.slice(0, 7));
  useEffect(() => { if (visible) setMonth(selected.slice(0, 7)); }, [visible, selected]);
  const today = todayDay();
  const [y, m] = month.split('-').map(Number);
  const first = Date.UTC(y, m - 1, 1);
  const lead = (new Date(first).getUTCDay() + 6) % 7; // Monday first
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => toDay(first + i * DAY))];
  while (cells.length % 7) cells.push(null);
  const shift = (n: number) => setMonth(toDay(Date.UTC(y, m - 1 + n, 1)).slice(0, 7));
  const canNext = month < today.slice(0, 7);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={s.scrim} onPress={onClose}>
        <Pressable style={s.calendar} onPress={() => {}}>
          <Text style={s.calendarTitle}>{title}</Text>
          <View style={s.monthRow}>
            <TouchableOpacity onPress={() => shift(-1)} style={s.monthButton} accessibilityLabel="Mois précédent"><ChevronLeft color={Colors.white} size={20} /></TouchableOpacity>
            <Text style={s.monthText}>{MONTHS[m - 1]} {y}</Text>
            <TouchableOpacity onPress={() => canNext && shift(1)} style={[s.monthButton, !canNext && { opacity: 0.3 }]} accessibilityLabel="Mois suivant"><ChevronRight color={Colors.white} size={20} /></TouchableOpacity>
          </View>
          <View style={s.grid}>
            {WEEKDAYS.map((w, i) => <Text key={i} style={[s.cell, s.weekday]}>{w}</Text>)}
            {cells.map((day, i) => {
              if (!day) return <View key={i} style={s.cell} />;
              const future = day > today;
              const isSel = day === selected;
              return (
                <TouchableOpacity key={day} disabled={future} onPress={() => onPick(day)} style={[s.cell, isSel && s.cellSelected]}>
                  <Text style={[s.cellText, day === today && s.cellToday, isSel && s.cellTextSelected, future && { opacity: 0.25 }]}>{Number(day.slice(8))}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity onPress={onClose} style={s.calendarClose}><Text style={s.calendarCloseText}>Fermer</Text></TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const card = { backgroundColor: Colors.adminCard, borderRadius: 22, borderWidth: 1, borderColor: Colors.adminBorder, padding: 16 } as const;

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.adminBg },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 16, paddingHorizontal: 16, backgroundColor: Colors.adminSurface, borderBottomWidth: 1, borderBottomColor: Colors.adminBorder },
  backButton: { padding: 3 },
  headerIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: 'rgba(25,211,197,0.12)' },
  headerTitle: { fontFamily: Font.bodyExtraBold, color: Colors.white, fontSize: 16 },
  headerSubtitle: { fontFamily: Font.body, color: Colors.textSecondary, fontSize: 11, marginTop: 2 },

  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: { height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: Colors.adminBorder, backgroundColor: Colors.adminSurface, justifyContent: 'center' },
  presetActive: { backgroundColor: Colors.admin, borderColor: Colors.admin },
  presetText: { color: Colors.textSecondary, fontFamily: Font.bodyBold, fontSize: 13 },
  presetTextActive: { color: Colors.adminBg },
  dates: { flexDirection: 'row', gap: 10 },
  dateButton: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: Colors.adminBorder, backgroundColor: Colors.adminSurface },
  dateButtonActive: { borderColor: Colors.admin },
  dateLabel: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 11 },
  dateValue: { color: Colors.white, fontFamily: Font.bodyBold, fontSize: 14 },

  period: { color: Colors.chrome, fontFamily: Font.title, fontSize: 22, marginTop: 4 },
  totals: { flexDirection: 'row', gap: 10 },
  totalCard: { ...card, flex: 1, borderColor: Colors.adminBorder, gap: 4 },
  totalIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  totalLabel: { color: Colors.textSecondary, fontFamily: Font.bodySemiBold, fontSize: 12 },
  totalValue: { fontFamily: Font.title, fontSize: 22 },
  totalCount: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 12 },

  balance: { ...card, flexDirection: 'row', alignItems: 'center' },
  balanceLabel: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 12 },
  balanceValue: { fontFamily: Font.title, fontSize: 24, marginTop: 2 },
  balanceCount: { color: Colors.white, fontFamily: Font.title, fontSize: 24, marginTop: 2 },

  others: { flexDirection: 'row', gap: 10 },
  other: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 16, backgroundColor: Colors.adminSurface, borderWidth: 1, borderColor: Colors.adminBorder },
  otherValue: { fontFamily: Font.title, fontSize: 20 },
  otherLabel: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 11 },

  card,
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  cardTitle: { color: Colors.chrome, fontFamily: Font.title, fontSize: 16 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 11 },
  barLabel: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 10, marginTop: 6 },
  chartHint: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 11, marginTop: 10 },

  splitRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  splitBorder: { borderTopWidth: 1, borderTopColor: Colors.adminBorder },
  splitName: { color: Colors.white, fontFamily: Font.bodyBold, fontSize: 14 },
  splitCount: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 12 },
  splitAmount: { fontFamily: Font.bodyBold, fontSize: 13 },
  emptyText: { color: Colors.textSecondary, fontFamily: Font.body, fontSize: 13 },

  errorBox: { ...card, alignItems: 'center', gap: 12, marginTop: 20 },
  errorText: { color: Colors.textSecondary, fontFamily: Font.body, textAlign: 'center' },
  retry: { paddingHorizontal: 18, height: 38, borderRadius: 19, backgroundColor: Colors.admin, justifyContent: 'center' },
  retryText: { color: Colors.adminBg, fontFamily: Font.bodyBold },

  scrim: { flex: 1, backgroundColor: pick('rgba(2,8,12,0.7)', 'rgba(12,30,36,0.45)'), alignItems: 'center', justifyContent: 'center', padding: 20 },
  calendar: { width: '100%', maxWidth: 360, borderRadius: 24, padding: 18, backgroundColor: Colors.adminSurface, borderWidth: 1, borderColor: Colors.adminBorder },
  calendarTitle: { color: Colors.white, fontFamily: Font.title, fontSize: 18, marginBottom: 10 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  monthButton: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.adminCard },
  monthText: { color: Colors.white, fontFamily: Font.bodyBold, fontSize: 15, textTransform: 'capitalize' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  weekday: { color: Colors.textSecondary, fontFamily: Font.bodyBold, fontSize: 11, textAlign: 'center', textAlignVertical: 'center', lineHeight: 40 },
  cellSelected: { backgroundColor: Colors.admin },
  cellText: { color: Colors.white, fontFamily: Font.bodySemiBold, fontSize: 14 },
  cellToday: { color: Colors.admin },
  cellTextSelected: { color: Colors.adminBg },
  calendarClose: { alignSelf: 'flex-end', marginTop: 8, paddingHorizontal: 14, paddingVertical: 8 },
  calendarCloseText: { color: Colors.admin, fontFamily: Font.bodyBold },
});
