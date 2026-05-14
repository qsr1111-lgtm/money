"import { useEffect } from \"react\";
import { View, ActivityIndicator, Text, StyleSheet } from \"react-native\";
import { useRouter } from \"expo-router\";
import { useAuth } from \"../src/auth\";
import { Colors } from \"../src/theme\";

export default function Index() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace(\"/login\");
    } else if (!user.onboarded) {
      router.replace(\"/onboarding\");
    } else {
      router.replace(\"/(tabs)\");
    }
  }, [user, loading]);

  return (
    <View style={styles.container} testID=\"splash-screen\">
      <Text style={styles.logo}>MoneyMind</Text>
      <Text style={styles.tagline}>AI Financial Assistant</Text>
      <ActivityIndicator color={Colors.accent} style={{ marginTop: 24 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg, alignItems: \"center\", justifyContent: \"center\" },
  logo: { color: Colors.accent, fontSize: 42, fontWeight: \"800\", letterSpacing: -1 },
  tagline: { color: Colors.textSecondary, fontSize: 14, marginTop: 6 },
});
"