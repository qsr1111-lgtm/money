"import { Tabs } from \"expo-router\";
import { Ionicons } from \"@expo/vector-icons\";
import { Colors } from \"../../src/theme\";
import { Platform } from \"react-native\";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: Colors.accent,
        tabBarInactiveTintColor: Colors.textTertiary,
        tabBarStyle: {
          backgroundColor: \"rgba(8,10,15,0.95)\",
          borderTopColor: Colors.border,
          borderTopWidth: 1,
          height: Platform.OS === \"ios\" ? 84 : 64,
          paddingTop: 8,
          paddingBottom: Platform.OS === \"ios\" ? 28 : 10,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: \"600\" },
      }}
    >
      <Tabs.Screen
        name=\"index\"
        options={{
          title: \"Главная\",
          tabBarIcon: ({ color, size }) => <Ionicons name=\"home\" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name=\"operations\"
        options={{
          title: \"Операции\",
          tabBarIcon: ({ color, size }) => <Ionicons name=\"swap-vertical\" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name=\"analytics\"
        options={{
          title: \"Аналитика\",
          tabBarIcon: ({ color, size }) => <Ionicons name=\"pie-chart\" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name=\"ai\"
        options={{
          title: \"AI\",
          tabBarIcon: ({ color, size }) => <Ionicons name=\"sparkles\" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name=\"profile\"
        options={{
          title: \"Профиль\",
          tabBarIcon: ({ color, size }) => <Ionicons name=\"person-circle\" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
"