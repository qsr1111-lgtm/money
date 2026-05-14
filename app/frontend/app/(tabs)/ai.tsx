"import { useEffect, useRef, useState } from \"react\";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from \"react-native\";
import { SafeAreaView } from \"react-native-safe-area-context\";
import { Ionicons } from \"@expo/vector-icons\";
import { Colors, Radius } from \"../../src/theme\";
import api from \"../../src/api\";

const QUICK_ACTIONS = [
  \"Анализ месяца\",
  \"Где я переплатил?\",
  \"Найди лишние траты\",
  \"План до зарплаты\",
  \"План закрытия кредитов\",
  \"План накоплений\",
  \"Что будет через 30 дней?\",
  \"Сколько я могу потратить сегодня?\",
];

export default function AIScreen() {
  const [messages, setMessages] = useState<{ role: \"user\" | \"ai\"; text: string }[]>([]);
  const [input, setInput] = useState(\"\");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.get(\"/ai/history\");
        const hist: any[] = [];
        for (const m of r.data) {
          hist.push({ role: \"user\", text: m.user_message });
          hist.push({ role: \"ai\", text: m.ai_response });
        }
        if (hist.length === 0) {
          hist.push({ role: \"ai\", text: \"Привет! Я твой финансовый AI-помощник. Спроси меня про твои деньги, кредиты, цели — или нажми готовую кнопку ниже.\" });
        }
        setMessages(hist);
      } catch {}
    })();
  }, []);

  const send = async (text?: string) => {
    const msg = (text ?? input).trim();
    if (!msg || sending) return;
    setMessages((m) => [...m, { role: \"user\", text: msg }]);
    setInput(\"\");
    setSending(true);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    try {
      const r = await api.post(\"/ai/chat\", { message: msg });
      setMessages((m) => [...m, { role: \"ai\", text: r.data.reply }]);
    } catch (e: any) {
      setMessages((m) => [...m, { role: \"ai\", text: \"⚠️ Не удалось получить ответ. Проверь подключение.\" }]);
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={[\"top\"]}>
      <View style={styles.header}>
        <View style={styles.aiAvatar}>
          <Ionicons name=\"sparkles\" size={20} color={Colors.bg} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>MoneyMind AI</Text>
          <Text style={styles.subtitle}>Claude Sonnet 4.5 · твой советник</Text>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === \"ios\" ? \"padding\" : \"height\"} style={{ flex: 1 }} keyboardVerticalOffset={80}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
        >
          {messages.map((m, i) => (
            <View key={i} style={[styles.bubbleWrap, m.role === \"user\" && { alignItems: \"flex-end\" }]}>
              <View style={[styles.bubble, m.role === \"user\" ? styles.bubbleUser : styles.bubbleAi]}>
                <Text style={[styles.bubbleText, m.role === \"user\" && { color: Colors.bg }]}>{m.text}</Text>
              </View>
            </View>
          ))}
          {sending && (
            <View style={styles.bubbleWrap}>
              <View style={[styles.bubble, styles.bubbleAi]}>
                <ActivityIndicator color={Colors.accent} size=\"small\" />
              </View>
            </View>
          )}
        </ScrollView>

        {/* Quick actions */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {QUICK_ACTIONS.map((q) => (
            <TouchableOpacity
              key={q}
              testID={`qa-${q}`}
              style={styles.chip}
              disabled={sending}
              onPress={() => send(q)}
            >
              <Text style={styles.chipText}>{q}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Input */}
        <View style={styles.inputRow}>
          <TextInput
            testID=\"ai-input\"
            style={styles.input}
            placeholder=\"Спроси AI...\"
            placeholderTextColor={Colors.textTertiary}
            value={input}
            onChangeText={setInput}
            onSubmitEditing={() => send()}
          />
          <TouchableOpacity testID=\"ai-send\" style={styles.sendBtn} onPress={() => send()} disabled={sending || !input.trim()}>
            <Ionicons name=\"arrow-up\" size={20} color={Colors.bg} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg },
  header: { flexDirection: \"row\", alignItems: \"center\", gap: 12, padding: 20, paddingBottom: 10 },
  aiAvatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.accent,
    alignItems: \"center\", justifyContent: \"center\",
    shadowColor: Colors.accent, shadowOpacity: 0.5, shadowRadius: 12,
  },
  title: { color: Colors.textPrimary, fontSize: 18, fontWeight: \"700\" },
  subtitle: { color: Colors.textSecondary, fontSize: 12 },
  scroll: { padding: 16, paddingBottom: 20 },
  bubbleWrap: { marginBottom: 10 },
  bubble: { maxWidth: \"85%\", borderRadius: 18, padding: 14 },
  bubbleAi: { backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border, borderTopLeftRadius: 4 },
  bubbleUser: { backgroundColor: Colors.accent, borderTopRightRadius: 4 },
  bubbleText: { color: Colors.textPrimary, fontSize: 14, lineHeight: 20 },
  chips: { flexDirection: \"row\", gap: 8, paddingHorizontal: 16, paddingVertical: 10 },
  chip: {
    backgroundColor: Colors.surface, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: Colors.border,
  },
  chipText: { color: Colors.accent, fontSize: 13, fontWeight: \"600\" },
  inputRow: {
    flexDirection: \"row\", alignItems: \"center\", gap: 10,
    padding: 12, paddingBottom: Platform.OS === \"ios\" ? 12 : 16,
    borderTopWidth: 1, borderTopColor: Colors.border,
  },
  input: {
    flex: 1, backgroundColor: Colors.surface, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 12,
    color: Colors.textPrimary, fontSize: 14, borderWidth: 1, borderColor: Colors.border,
  },
  sendBtn: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.accent,
    alignItems: \"center\", justifyContent: \"center\",
  },
});
"