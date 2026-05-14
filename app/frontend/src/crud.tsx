"import { useCallback, useState } from \"react\";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Modal, Alert,
  KeyboardAvoidingView, Platform,
} from \"react-native\";
import { useRouter, useFocusEffect } from \"expo-router\";
import { SafeAreaView } from \"react-native-safe-area-context\";
import { Ionicons } from \"@expo/vector-icons\";
import { Colors, Radius, formatMoney } from \"../src/theme\";
import api from \"../src/api\";
import { useAuth } from \"../src/auth\";

type Config = {
  endpoint: string;
  title: string;
  icon: string;
  color: string;
  emptyText: string;
  fields: { key: string; label: string; type?: \"text\" | \"number\" | \"select\"; options?: { v: string; l: string }[]; placeholder?: string; default?: any }[];
  render: (it: any, currency: string) => { title: string; sub: string; amount: string; progress?: number; meta?: string };
};

export const CRUDConfigs: { [k: string]: Config } = {
  loans: {
    endpoint: \"/loans\",
    title: \"Кредиты и ипотека\",
    icon: \"card\",
    color: \"#F43F5E\",
    emptyText: \"Нет кредитов — отлично!\",
    fields: [
      { key: \"name\", label: \"Название\", placeholder: \"Ипотека\" },
      { key: \"type\", label: \"Тип\", type: \"select\", default: \"loan\", options: [
        { v: \"loan\", l: \"Кредит\" }, { v: \"mortgage\", l: \"Ипотека\" }, { v: \"installment\", l: \"Рассрочка\" }, { v: \"credit_card\", l: \"Кредитка\" },
      ]},
      { key: \"principal\", label: \"Изначальная сумма\", type: \"number\", placeholder: \"1000000\" },
      { key: \"remaining_amount\", label: \"Остаток долга\", type: \"number\", placeholder: \"850000\" },
      { key: \"monthly_payment\", label: \"Ежемесячный платёж\", type: \"number\", placeholder: \"25000\" },
      { key: \"interest_rate\", label: \"Ставка %\", type: \"number\", placeholder: \"11.5\" },
      { key: \"payment_day\", label: \"День платежа (1–28)\", type: \"number\", placeholder: \"15\", default: 15 },
    ],
    render: (it, cur) => ({
      title: it.name,
      sub: `${it.interest_rate}% · платёж ${formatMoney(it.monthly_payment, cur)}/мес`,
      amount: formatMoney(it.remaining_amount, cur),
      progress: it.principal > 0 ? 1 - it.remaining_amount / it.principal : 0,
      meta: `Платёж ${it.payment_day} числа`,
    }),
  },
  subscriptions: {
    endpoint: \"/subscriptions\",
    title: \"Подписки\",
    icon: \"repeat\",
    color: \"#A855F7\",
    emptyText: \"Нет подписок\",
    fields: [
      { key: \"name\", label: \"Название\", placeholder: \"Netflix\" },
      { key: \"amount\", label: \"Сумма\", type: \"number\", placeholder: \"799\" },
      { key: \"billing_period\", label: \"Период\", type: \"select\", default: \"monthly\", options: [
        { v: \"monthly\", l: \"Месяц\" }, { v: \"yearly\", l: \"Год\" }, { v: \"weekly\", l: \"Неделя\" },
      ]},
      { key: \"next_payment_date\", label: \"Следующее списание (YYYY-MM-DD)\", placeholder: \"2026-03-15\" },
    ],
    render: (it, cur) => ({
      title: it.name,
      sub: it.billing_period === \"monthly\" ? \"ежемесячно\" : it.billing_period === \"yearly\" ? \"ежегодно\" : \"еженедельно\",
      amount: formatMoney(it.amount, cur),
      meta: `След. списание: ${(it.next_payment_date || \"\").slice(0, 10)}`,
    }),
  },
  goals: {
    endpoint: \"/goals\",
    title: \"Цели и накопления\",
    icon: \"flag\",
    color: \"#00E5FF\",
    emptyText: \"Создай первую цель\",
    fields: [
      { key: \"name\", label: \"Цель\", placeholder: \"Отпуск\" },
      { key: \"target_amount\", label: \"Сколько нужно\", type: \"number\", placeholder: \"150000\" },
      { key: \"current_amount\", label: \"Уже накоплено\", type: \"number\", placeholder: \"30000\", default: 0 },
      { key: \"deadline\", label: \"Дедлайн (YYYY-MM-DD)\", placeholder: \"2026-12-31\" },
    ],
    render: (it, cur) => ({
      title: it.name,
      sub: `${formatMoney(it.current_amount, cur)} из ${formatMoney(it.target_amount, cur)}`,
      amount: `${Math.round((it.current_amount / (it.target_amount || 1)) * 100)}%`,
      progress: it.current_amount / (it.target_amount || 1),
      meta: it.deadline ? `до ${(it.deadline || \"\").slice(0, 10)}` : undefined,
    }),
  },
  debts: {
    endpoint: \"/debts\",
    title: \"Долги\",
    icon: \"people\",
    color: \"#FBBF24\",
    emptyText: \"Нет долгов\",
    fields: [
      { key: \"direction\", label: \"Тип\", type: \"select\", default: \"i_owe\", options: [
        { v: \"i_owe\", l: \"Я должен\" }, { v: \"owed_to_me\", l: \"Мне должны\" },
      ]},
      { key: \"person_name\", label: \"Кому/Кто\", placeholder: \"Алексей\" },
      { key: \"amount\", label: \"Сумма\", type: \"number\", placeholder: \"10000\" },
      { key: \"remaining_amount\", label: \"Остаток\", type: \"number\", placeholder: \"10000\" },
      { key: \"due_date\", label: \"Дата возврата (YYYY-MM-DD)\", placeholder: \"2026-03-01\" },
      { key: \"note\", label: \"Комментарий\" },
    ],
    render: (it, cur) => ({
      title: it.person_name,
      sub: it.direction === \"i_owe\" ? \"Я должен\" : \"Мне должны\",
      amount: formatMoney(it.remaining_amount, cur),
      meta: it.due_date ? `до ${(it.due_date || \"\").slice(0, 10)}` : it.note,
    }),
  },
};

export default function CRUDScreen({ kind }: { kind: keyof typeof CRUDConfigs }) {
  const router = useRouter();
  const { user } = useAuth();
  const cfg = CRUDConfigs[kind];
  const [items, setItems] = useState<any[]>([]);
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState<any>({});

  const load = async () => {
    const r = await api.get(cfg.endpoint);
    setItems(r.data);
  };
  useFocusEffect(useCallback(() => { load(); }, [kind]));

  const openNew = () => {
    const init: any = {};
    for (const f of cfg.fields) init[f.key] = f.default ?? \"\";
    setForm(init);
    setModal(true);
  };

  const save = async () => {
    const body: any = { ...form };
    for (const f of cfg.fields) {
      if (f.type === \"number\") body[f.key] = parseFloat(body[f.key]) || 0;
    }
    try {
      await api.post(cfg.endpoint, body);
      setModal(false);
      load();
    } catch (e: any) {
      Alert.alert(\"Ошибка\", e?.response?.data?.detail || \"Не удалось сохранить\");
    }
  };

  const del = (id: string) => {
    Alert.alert(\"Удалить?\", \"\", [
      { text: \"Отмена\" },
      { text: \"Удалить\", style: \"destructive\", onPress: async () => { await api.delete(`${cfg.endpoint}/${id}`); load(); } },
    ]);
  };

  const currency = user?.currency || \"RUB\";

  return (
    <SafeAreaView style={styles.container} edges={[\"top\"]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()}><Ionicons name=\"arrow-back\" size={24} color={Colors.textPrimary} /></TouchableOpacity>
        <Text style={styles.title}>{cfg.title}</Text>
        <TouchableOpacity testID={`add-${kind}`} style={[styles.addBtn, { backgroundColor: cfg.color }]} onPress={openNew}>
          <Ionicons name=\"add\" size={22} color={Colors.bg} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        {items.length === 0 && (
          <View style={styles.empty}>
            <Ionicons name={cfg.icon as any} size={48} color={Colors.textTertiary} />
            <Text style={styles.emptyText}>{cfg.emptyText}</Text>
          </View>
        )}
        {items.map((it) => {
          const r = cfg.render(it, currency);
          return (
            <TouchableOpacity key={it.id} testID={`item-${it.id}`} style={styles.card} onLongPress={() => del(it.id)}>
              <View style={[styles.iconWrap, { backgroundColor: cfg.color + \"20\" }]}>
                <Ionicons name={cfg.icon as any} size={20} color={cfg.color} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle}>{r.title}</Text>
                <Text style={styles.itemSub}>{r.sub}</Text>
                {r.progress !== undefined && (
                  <View style={styles.barBg}>
                    <View style={[styles.barFill, { width: `${Math.max(0, Math.min(100, r.progress * 100))}%`, backgroundColor: cfg.color }]} />
                  </View>
                )}
                {r.meta && <Text style={styles.itemMeta}>{r.meta}</Text>}
              </View>
              <Text style={[styles.itemAmount, { color: cfg.color }]}>{r.amount}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <Modal visible={modal} transparent animationType=\"slide\" onRequestClose={() => setModal(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === \"ios\" ? \"padding\" : \"height\"} style={{ flex: 1 }}>
          <View style={styles.modalBg}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Новое</Text>
                <TouchableOpacity onPress={() => setModal(false)}><Ionicons name=\"close\" size={24} color={Colors.textPrimary} /></TouchableOpacity>
              </View>
              <ScrollView style={{ maxHeight: 500 }}>
                {cfg.fields.map((f) => (
                  <View key={f.key}>
                    <Text style={styles.flabel}>{f.label}</Text>
                    {f.type === \"select\" ? (
                      <View style={styles.selectRow}>
                        {f.options!.map((o) => (
                          <TouchableOpacity
                            key={o.v}
                            style={[styles.selChip, form[f.key] === o.v && { backgroundColor: cfg.color, borderColor: cfg.color }]}
                            onPress={() => setForm({ ...form, [f.key]: o.v })}
                          >
                            <Text style={[styles.selText, form[f.key] === o.v && { color: Colors.bg }]}>{o.l}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    ) : (
                      <TextInput
                        testID={`field-${f.key}`}
                        style={styles.finput}
                        placeholder={f.placeholder || \"\"}
                        placeholderTextColor={Colors.textTertiary}
                        keyboardType={f.type === \"number\" ? \"decimal-pad\" : \"default\"}
                        value={String(form[f.key] ?? \"\")}
                        onChangeText={(v) => setForm({ ...form, [f.key]: v })}
                      />
                    )}
                  </View>
                ))}
              </ScrollView>
              <TouchableOpacity testID=\"modal-save\" style={[styles.saveBtn, { backgroundColor: cfg.color }]} onPress={save}>
                <Text style={styles.saveText}>Сохранить</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: \"row\", alignItems: \"center\", justifyContent: \"space-between\", padding: 16 },
  title: { color: Colors.textPrimary, fontSize: 19, fontWeight: \"800\", flex: 1, marginLeft: 12 },
  addBtn: { width: 38, height: 38, borderRadius: 19, alignItems: \"center\", justifyContent: \"center\" },
  scroll: { padding: 20, gap: 10 },
  empty: { alignItems: \"center\", paddingTop: 80, gap: 12 },
  emptyText: { color: Colors.textSecondary, fontSize: 14 },
  card: { flexDirection: \"row\", alignItems: \"flex-start\", gap: 12, padding: 16, backgroundColor: Colors.surface, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.border, marginBottom: 10 },
  iconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: \"center\", justifyContent: \"center\" },
  itemTitle: { color: Colors.textPrimary, fontSize: 15, fontWeight: \"700\" },
  itemSub: { color: Colors.textSecondary, fontSize: 12, marginTop: 2 },
  itemMeta: { color: Colors.textTertiary, fontSize: 11, marginTop: 6 },
  itemAmount: { fontSize: 16, fontWeight: \"800\" },
  barBg: { height: 6, backgroundColor: \"rgba(255,255,255,0.06)\", borderRadius: 3, marginTop: 8, overflow: \"hidden\" },
  barFill: { height: \"100%\", borderRadius: 3 },
  modalBg: { flex: 1, backgroundColor: \"rgba(0,0,0,0.75)\", justifyContent: \"flex-end\" },
  modalCard: { backgroundColor: Colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 30 },
  modalHeader: { flexDirection: \"row\", alignItems: \"center\", justifyContent: \"space-between\", marginBottom: 12 },
  modalTitle: { color: Colors.textPrimary, fontSize: 18, fontWeight: \"700\" },
  flabel: { color: Colors.textSecondary, fontSize: 12, marginTop: 12, marginBottom: 6, marginLeft: 4 },
  finput: { backgroundColor: Colors.bg, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 13, color: Colors.textPrimary, fontSize: 15, borderWidth: 1, borderColor: Colors.border },
  selectRow: { flexDirection: \"row\", flexWrap: \"wrap\", gap: 8 },
  selChip: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: Colors.bg, borderWidth: 1, borderColor: Colors.border },
  selText: { color: Colors.textPrimary, fontSize: 13, fontWeight: \"600\" },
  saveBtn: { borderRadius: 14, paddingVertical: 14, alignItems: \"center\", marginTop: 18 },
  saveText: { color: Colors.bg, fontSize: 15, fontWeight: \"700\" },
});
"