import { webSidebarStyles } from '@/components/webSidebarStyles';
import { Colors } from '@/constants/colors';
import { Font } from '@/constants/fonts';
import { getApiErrorMessage } from '@/data_api/lib/logger';
import { accountService, type FoundAccount } from '@/data_api/services/accountService';
import { useWideWeb } from '@/hooks/useWideWeb';
import { router } from 'expo-router';
import { Check, ChevronLeft, Copy, KeyRound, RefreshCw, Search } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Clipboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const ROLE_LABEL: Record<string, string> = { USER: 'Client', ADMIN: 'Administrateur' };

/** Easy to read out on the phone: no 0/O or 1/l, 8 characters, letters and digits. */
const generatePassword = () => {
  const letters = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const pick = (set: string) => set[Math.floor(Math.random() * set.length)];
  return `${pick(letters).toUpperCase()}${pick(letters)}${pick(letters)}${pick(letters)}${pick(digits)}${pick(digits)}${pick(digits)}${pick(digits)}`;
};

const formatDate = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
};

/**
 * Admin: a client forgot their password. Find the account (phone number, name or email), then give it
 * a new password, to pass on to the client, who can sign in with it right away.
 */
export default function AdminPasswordScreen() {
  const insets = useSafeAreaInsets();
  const wide = useWideWeb();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<FoundAccount[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<FoundAccount | null>(null);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ account: FoundAccount; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Search as the admin types (at least 3 characters), after a short pause.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) { setResults(null); return; }
    let cancelled = false;
    const timer = setTimeout(() => {
      setSearching(true);
      accountService.lookup(q)
        .then((items) => { if (!cancelled) setResults(items); })
        .catch(() => { if (!cancelled) setResults([]); })
        .finally(() => { if (!cancelled) setSearching(false); });
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query]);

  const choose = (account: FoundAccount) => {
    setSelected(account);
    setPassword(generatePassword());
    setDone(null);
    setCopied(false);
  };

  const save = () => {
    if (!selected) return;
    const value = password.trim();
    if (value.length < 8) {
      Alert.alert('Mot de passe trop court', 'Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    const who = selected.nom || selected.telephone || selected.email || `ID ${selected.id}`;
    Alert.alert(
      'Changer le mot de passe ?',
      `Le compte de ${who} aura ce nouveau mot de passe : ${value}\nL’ancien ne marchera plus.`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Changer',
          style: 'destructive',
          onPress: async () => {
            setSaving(true);
            try {
              await accountService.resetPassword(selected.id, value);
              setDone({ account: selected, password: value });
              setSelected(null);
            } catch (error) {
              Alert.alert('Erreur', getApiErrorMessage(error) || 'Impossible de changer le mot de passe. Réessayez.');
            } finally {
              setSaving(false);
            }
          },
        },
      ],
    );
  };

  const copyDone = () => {
    if (!done) return;
    const login = done.account.telephone || done.account.email || '';
    Clipboard.setString(`Votre nouveau mot de passe JM Services : ${done.password}${login ? `\nConnectez-vous avec : ${login}` : ''}`);
    setCopied(true);
  };

  return (
    <KeyboardAvoidingView style={s.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.header, { paddingTop: Math.max(insets.top, 20) + 12 }]}>
        <TouchableOpacity onPress={() => (router.canGoBack() ? router.back() : router.replace('/(admin)/admin-home' as any))} style={s.backButton} accessibilityLabel="Retour">
          <ChevronLeft color={Colors.white} size={24} />
        </TouchableOpacity>
        <View style={s.headerIcon}><KeyRound color={Colors.admin} size={18} /></View>
        <View style={{ flex: 1 }}>
          <Text style={s.headerTitle}>Mot de passe d’un client</Text>
          <Text style={s.headerSubtitle}>Retrouver un compte et lui donner un nouveau mot de passe</Text>
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[{ padding: 20, paddingBottom: insets.bottom + 40, gap: 14 }, wide && webSidebarStyles.readable]}
      >
        {done && (
          <View style={[s.card, s.doneCard]}>
            <View style={s.doneHead}>
              <Check color={Colors.success} size={20} />
              <Text style={s.doneTitle}>Mot de passe changé</Text>
            </View>
            <Text style={s.doneText}>
              {done.account.nom || 'Ce compte'} peut se connecter avec{done.account.telephone ? ` son numéro ${done.account.telephone}` : done.account.email ? ` son e-mail ${done.account.email}` : ' son identifiant'} et ce mot de passe :
            </Text>
            <Text style={s.donePassword} selectable>{done.password}</Text>
            <TouchableOpacity style={s.secondaryButton} onPress={copyDone} accessibilityRole="button">
              {copied ? <Check color={Colors.admin} size={16} /> : <Copy color={Colors.admin} size={16} />}
              <Text style={s.secondaryButtonText}>{copied ? 'Message copié' : 'Copier le message pour le client'}</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={s.searchBox}>
          <Search color={Colors.textSecondary} size={18} />
          <TextInput
            style={s.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Numéro de téléphone, nom ou e-mail"
            placeholderTextColor={Colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {searching && <ActivityIndicator color={Colors.admin} size="small" />}
        </View>
        <Text style={s.hint}>Pour un numéro, les 8 derniers chiffres suffisent (ex : 90 12 34 56).</Text>

        {results && results.length === 0 && !searching && (
          <Text style={s.empty}>Aucun compte trouvé.</Text>
        )}

        {results?.map((account) => {
          const isSelected = selected?.id === account.id;
          return (
            <View key={account.id} style={[s.card, isSelected && s.cardSelected]}>
              <TouchableOpacity onPress={() => choose(account)} activeOpacity={0.8} accessibilityRole="button">
                <View style={s.accountHead}>
                  <Text style={s.accountName} numberOfLines={1}>{account.nom || 'Sans nom'}</Text>
                  <Text style={s.accountRole}>{ROLE_LABEL[account.role] ?? account.role}</Text>
                </View>
                {!!account.telephone && <Text style={s.accountLine}>📞 {account.telephone}</Text>}
                {!!account.email && <Text style={s.accountLine}>✉️ {account.email}</Text>}
                <Text style={s.accountMeta}>ID {account.id}{account.createdAt ? ` · inscrit le ${formatDate(account.createdAt)}` : ''}</Text>
                {!isSelected && <Text style={s.accountAction}>Changer le mot de passe ›</Text>}
              </TouchableOpacity>

              {isSelected && (
                <View style={s.form}>
                  <Text style={s.formLabel}>Nouveau mot de passe</Text>
                  <View style={s.passwordRow}>
                    <TextInput
                      style={s.passwordInput}
                      value={password}
                      onChangeText={setPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholder="8 caractères minimum"
                      placeholderTextColor={Colors.textSecondary}
                    />
                    <TouchableOpacity style={s.iconButton} onPress={() => setPassword(generatePassword())} accessibilityLabel="Générer un autre mot de passe">
                      <RefreshCw color={Colors.admin} size={18} />
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    style={[s.primaryButton, (saving || password.trim().length < 8) && { opacity: 0.5 }]}
                    onPress={save}
                    disabled={saving || password.trim().length < 8}
                    accessibilityRole="button"
                  >
                    {saving ? <ActivityIndicator color={Colors.adminBg} /> : <Text style={s.primaryButtonText}>Enregistrer le mot de passe</Text>}
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setSelected(null)} style={{ alignSelf: 'center', padding: 6 }}>
                    <Text style={s.cancelText}>Annuler</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          );
        })}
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
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: Colors.adminBorder, backgroundColor: Colors.adminCard },
  searchInput: { flex: 1, color: Colors.white, fontFamily: Font.body, fontSize: 15, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } as any : {}) },
  hint: { fontFamily: Font.body, color: Colors.textSecondary, fontSize: 12, marginTop: -6 },
  empty: { fontFamily: Font.body, color: Colors.textSecondary, fontSize: 14, textAlign: 'center', marginTop: 12 },
  card: { backgroundColor: Colors.adminCard, borderRadius: 20, borderWidth: 1, borderColor: Colors.adminBorder, padding: 16 },
  cardSelected: { borderColor: Colors.admin },
  accountHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  accountName: { flex: 1, fontFamily: Font.bodyBold, color: Colors.white, fontSize: 15 },
  accountRole: { fontFamily: Font.bodyBold, color: Colors.admin, fontSize: 11 },
  accountLine: { fontFamily: Font.body, color: Colors.white, fontSize: 13, marginTop: 6 },
  accountMeta: { fontFamily: Font.body, color: Colors.textSecondary, fontSize: 11, marginTop: 6 },
  accountAction: { fontFamily: Font.bodyBold, color: Colors.admin, fontSize: 13, marginTop: 10 },
  form: { marginTop: 14, gap: 10, borderTopWidth: 1, borderTopColor: Colors.adminBorder, paddingTop: 14 },
  formLabel: { fontFamily: Font.bodyBold, color: Colors.white, fontSize: 13 },
  passwordRow: { flexDirection: 'row', gap: 8 },
  passwordInput: { flex: 1, height: 48, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: Colors.adminBorder, backgroundColor: Colors.adminSurface, color: Colors.white, fontFamily: Font.bodyBold, fontSize: 17, letterSpacing: 1, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } as any : {}) },
  iconButton: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.adminBorder, backgroundColor: Colors.adminSurface },
  primaryButton: { height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.admin },
  primaryButtonText: { fontFamily: Font.bodyExtraBold, color: Colors.adminBg, fontSize: 15 },
  cancelText: { fontFamily: Font.body, color: Colors.textSecondary, fontSize: 13 },
  doneCard: { borderColor: Colors.success, gap: 10 },
  doneHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  doneTitle: { fontFamily: Font.bodyExtraBold, color: Colors.success, fontSize: 15 },
  doneText: { fontFamily: Font.body, color: Colors.white, fontSize: 13, lineHeight: 19 },
  donePassword: { fontFamily: Font.bodyExtraBold, color: Colors.white, fontSize: 24, letterSpacing: 2, textAlign: 'center', paddingVertical: 6 },
  secondaryButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44, borderRadius: 14, borderWidth: 1, borderColor: Colors.admin },
  secondaryButtonText: { fontFamily: Font.bodyBold, color: Colors.admin, fontSize: 14 },
});
