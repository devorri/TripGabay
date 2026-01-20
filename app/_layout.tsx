import FontAwesome from '@expo/vector-icons/FontAwesome';
import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import 'react-native-reanimated';

export {
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // We change this to (auth) so that the navigation system 
  // prioritizes the login flow on startup.
  initialRouteName: '(auth)',
};

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...FontAwesome.font,
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  // We use DefaultTheme only to ensure the "Light" style (White dominant)
  return (
    <ThemeProvider value={DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        {/* Auth Group: Login & Register */}
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        
        {/* Tabs Group: Passenger Home, Map, etc. */}
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        
        {/* Driver Group: Dashboard & Settings */}
        <Stack.Screen name="(driver)" options={{ headerShown: false }} />

        {/* Admin Group: Approvals & Fares */}
        <Stack.Screen name="(admin)" options={{ headerShown: false }} />
        
        <Stack.Screen name="modal" options={{ presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}