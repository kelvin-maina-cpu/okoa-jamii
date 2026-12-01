import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme, Theme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useEffect } from 'react';
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ForgotPasswordScreen } from './src/screens/ForgotPasswordScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import { ReportIncidentScreen } from './src/screens/ReportIncidentScreen';
import { MyReportsScreen } from './src/screens/MyReportsScreen';
import { IncidentDetailsScreen } from './src/screens/IncidentDetailsScreen';
import { SubmissionResultScreen } from './src/screens/SubmissionResultScreen';
import { colors } from './src/theme/colors';
import { initializeIncidentDatabase } from './src/services/incidentQueue';
import { startIncidentSyncManager, stopIncidentSyncManager } from './src/services/incidentSync';

type RootStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  Home: undefined;
  ReportIncident: undefined;
  MyReports: undefined;
  IncidentDetails: { incidentId?: string; localId?: string };
  SubmissionResult: import('./src/types/incidents').SubmissionResultParams;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

const navigationTheme: Theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.ivory,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    primary: colors.teal,
    notification: colors.red,
  },
};

function AuthNavigation() {
  const { user, tokens, initializing } = useAuth();

  useEffect(() => {
    void initializeIncidentDatabase().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (user && tokens) void startIncidentSyncManager(tokens.accessToken, user.id).catch(() => undefined);
    else stopIncidentSyncManager();
    return stopIncidentSyncManager;
  }, [tokens, user]);

  if (initializing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.teal} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.ivory },
          animation: 'slide_from_right',
        }}
      >
        {user ? (
          <>
            <Stack.Screen name="Home" component={HomeScreen} />
            <Stack.Screen name="ReportIncident" component={ReportIncidentScreen} />
            <Stack.Screen name="MyReports" component={MyReportsScreen} />
            <Stack.Screen name="IncidentDetails" component={IncidentDetailsScreen} />
            <Stack.Screen name="SubmissionResult" component={SubmissionResultScreen} options={{ gestureEnabled: false }} />
          </>
        ) : (
          <>
            <Stack.Screen name="Welcome" options={{ animation: 'fade' }}>
              {({ navigation }) => (
                <WelcomeScreen onLogin={() => navigation.navigate('Login')} onRegister={() => navigation.navigate('Register')} />
              )}
            </Stack.Screen>
            <Stack.Screen name="Login">
              {({ navigation }) => (
                <LoginScreen
                  onGoRegister={() => navigation.navigate('Register')}
                  onForgotPassword={() => navigation.navigate('ForgotPassword')}
                  onBack={() => navigation.goBack()}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="Register">
              {({ navigation }) => (
                <RegisterScreen onGoLogin={() => navigation.navigate('Login')} onBack={() => navigation.goBack()} />
              )}
            </Stack.Screen>
            <Stack.Screen name="ForgotPassword">
              {({ navigation }) => <ForgotPasswordScreen onBack={() => navigation.navigate('Login')} />}
            </Stack.Screen>
          </>
        )}
      </Stack.Navigator>
      <StatusBar style="light" />
    </NavigationContainer>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  // Render once fonts resolve; if loading fails, fall back to the system font rather than blocking the app.
  if (!fontsLoaded && !fontError) {
    return (
      <SafeAreaProvider>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.teal} />
        </View>
        <StatusBar style="light" />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <AuthNavigation />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ivory,
  },
});
