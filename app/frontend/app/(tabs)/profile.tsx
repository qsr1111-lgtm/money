"import { useState, useCallback } from \"react\";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, TextInput, Modal,
} from \"react-native\";
import { useRouter, useFocusEffect } from \"expo-router\";
import { SafeAreaView } from \"react-native-safe-area-context\";
import { Ionicons } from \"@expo/vector-icons\";
import { Colors, Radius, CURRENCIES, formatMoney } from \"../../src/theme\";
import api from \"../../src/api\";
import { useAuth } from \"../../src/auth\";

export default function Profile() {
  const router = useRouter();
  const { user, logout, refresh } = useAuth();
  const [accs, setAccs] = useState<any[]>([]);
  const [showCurrency, setShowCurrency] = useState(false);

  const load = async () => {
    try { const r = await api.get(\"/accounts\"); setAccs(r.data); } catch {}
  };
  useFocusEffect(useCallback(() => { load(); }, []));

  const changeCurrency = async (code: string) => {
    await api.patch(\"/auth/me\", { currency: code });
    await refresh();
    setShowCurrency(false);
  };

  const doLogout = () => {
    Alert.alert(\"Выйти?\", \"\", [
      { text: \"Отмена\" },
      { text: \"Выйти\", style: \"destructive\", onPress: async () => { await logout(); router.replace(\"/login\"); } },
    ]);
  };

  const currency = user?.currency || \"RUB\";
  const totalBalance = accs.reduce((s, a) => s + a.balance, 0);

  const sections = [
    { i: \"card\", t: \"Кредиты\", r: \"/loans\" },
    { i: \"repeat\", t: \"Подписки\", r: \"/subscriptions\" },
    { i: \"flag\", t: \"Цели\", r: \"/goals\" },
    { i: \"people\", t: \"Долги\", r: \"/debts\" },
    { i: \"stats-chart\", t: \"Бюджеты\", r: \"/budgets\" },
    { i: \"trending-up\", t: \"Прогноз\", r: \"/forecast\" },
  ];

  return (
    <SafeAreaView style={styles.container} edges={[\"top\"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.userCard}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{user?.name?.[0]?.toUpperCase()}</Text></View>
          <Text style={styles.name}>{user?.name}</Text>
          <Text style={styles.email}>{user?.email}</Text>
          <View style={styles.proBadge}>
            <Ionicons name=\"diamond\" size={12} color={Colors.bg} />
            <Text style={styles.proText}>Free план</Text>
          </View>
        </View>

        <View style={styles.balCard}>
          <Text style={styles.balLabel}>Общий баланс</Text>
          <Text style={styles.balAmount}>{formatMoney(totalBalance, currency)}</Text>
          <Text style={styles.balSub}>{accs.length} {accs.length === 1 ? \"счёт\" : \"счетов\"}</Text>
        </View>

        <Text style={styles.sectionTitle}>Управление</Text>
        <View style={styles.list}>
          {sections.map((s, i) => (
            <TouchableOpacity key={s.t} testID={`profile-${s.t}`} style={[styles.row, i > 0 && styles.rowBorder]} onPress={() => router.push(s.r as any)}>
              <Ionicons name={s.i as any} size={20} color={Colors.accent} />
              <Text style={styles.rowText}>{s.t}</Text>
              <Ionicons name=\"chevron-forward\" size={18} color={Colors.textTertiary} />
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Настройки</Text>
        <View style={styles.list}>
          <TouchableOpacity testID=\"change-currency\" style={styles.row} onPress={() => setShowCurrency(true)}>
            <Ionicons name=\"cash\" size={20} color={Colors.accentSecondary} />
            <Text style={styles.rowText}>Валюта</Text>
            <Text style={styles.rowVal}>{currency}</Text>
            <Ionicons name=\"chevron-forward\" size={18} color={Colors.textTertiary} />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.row, styles.rowBorder]} onPress={() => Alert.alert(\"Premium\", \"Скоро будет доступен Premium план с расширенным AI и сценариями 'что если'\")}>
            <Ionicons name=\"diamond\" size={20} color={Colors.accent} />
            <Text style={styles.rowText}>Улучшить до Pro</Text>
            <Ionicons name=\"chevron-forward\" size={18} color={Colors.textTertiary} />
          </TouchableOpacity>
          <TouchableOpacity testID=\"logout\" style={[styles.row, styles.rowBorder]} onPress={doLogout}>
            <Ionicons name=\"log-out\" size={20} color={Colors.danger} />
            <Text style={[styles.rowText, { color: Colors.danger }]}>Выйти</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.version}>MoneyMind AI · v1.0</Text>
      </ScrollView>

      <Modal visible={showCurrency} transparent animationType=\"slide\" onRequestClose={() => setShowCurrency(false)}>
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Выберите валюту</Text>
            <ScrollView style={{ maxHeight: 400 }}>
              {CURRENCIES.map((c) => (
                <TouchableOpacity key={c.code} testID={`pickcur-${c.code}`} style={styles.curRow} onPress={() => changeCurrency(c.code)}>
                  <Text style={styles.curSym}>{c.symbol}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowText}>{c.name}</Text>
                    <Text style={styles.rowSub}>{c.code}</Text>
                  </View>
                  {currency === c.code && <Ionicons name=\"checkmark-circle\" size={22} color={Colors.accent} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity style={styles.modalClose} onPress={() => setShowCurrency(false)}>
              <Text style={styles.modalCloseText}>Закрыть</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  scroll: { padding: 20, paddingBottom: 30 },
  userCard: { alignItems: \"center\", paddingVertical: 16 },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: Colors.accent, alignItems: \"center\", justifyContent: \"center\" },
  avatarText: { color: Colors.bg, fontSize: 30, fontWeight: \"800\" },
  name: { color: Colors.textPrimary, fontSize: 20, fontWeight: \"700\", marginTop: 12 },
  email: { color: Colors.textSecondary, fontSize: 13, marginTop: 4 },
  proBadge: { flexDirection: \"row\", alignItems: \"center\", gap: 6, backgroundColor: Colors.accent, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, marginTop: 12 },
  proText: { color: Colors.bg, fontSize: 12, fontWeight: \"700\" },
  balCard: { backgroundColor: Colors.surface, borderRadius: Radius.xl, padding: 22, marginTop: 16, borderWidth: 1, borderColor: Colors.border },
  balLabel: { color: Colors.textSecondary, fontSize: 13 },
  balAmount: { color: Colors.textPrimary, fontSize: 32, fontWeight: \"800\", marginTop: 6, letterSpacing: -1 },
  balSub: { color: Colors.textTertiary, fontSize: 12, marginTop: 4 },
  sectionTitle: { color: Colors.textPrimary, fontSize: 16, fontWeight: \"700\", marginTop: 24, marginBottom: 10 },
  list: { backgroundColor: Colors.surface, borderRadius: Radius.lg, padding: 4, borderWidth: 1, borderColor: Colors.border },
  row: { flexDirection: \"row\", alignItems: \"center\", gap: 14, padding: 14 },
  rowBorder: { borderTopWidth: 1, borderTopColor: Colors.border },
  rowText: { flex: 1, color: Colors.textPrimary, fontSize: 15, fontWeight: \"500\" },
  rowVal: { color: Colors.textSecondary, fontSize: 14 },
  rowSub: { color: Colors.textTertiary, fontSize: 12, marginTop: 2 },
  version: { color: Colors.textTertiary, fontSize: 12, textAlign: \"center\", marginTop: 24 },
  modalBg: { flex: 1, backgroundColor: \"rgba(0,0,0,0.7)\", justifyContent: \"flex-end\" },
  modalCard: { backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 30 },
  modalTitle: { color: Colors.textPrimary, fontSize: 18, fontWeight: \"700\", marginBottom: 12 },
  curRow: { flexDirection: \"row\", alignItems: \"center\", gap: 14, paddingVertical: 12 },
  curSym: { width: 36, color: Colors.accent, fontSize: 18, fontWeight: \"700\", textAlign: \"center\" },
  modalClose: { backgroundColor: Colors.bg, borderRadius: 16, paddingVertical: 14, alignItems: \"center\", marginTop: 12 },
  modalCloseText: { color: Colors.textPrimary, fontSize: 15, fontWeight: \"600\" },
});
"