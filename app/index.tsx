import { Redirect } from 'expo-router';

/**
 * TripGabay Root Entry Point
 * * Because this is located at app/index.tsx, it is the first file 
 * Expo Router looks for. We use it to redirect the user to the 
 * (auth) group so the Login screen appears first.
 */
export default function RootIndex() {
  return <Redirect href="/(auth)/login" />;
}