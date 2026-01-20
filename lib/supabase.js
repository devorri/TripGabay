import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

// We use "logical OR" to provide strings so createClient doesn't see 'undefined'
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://uphlkrcieinggtperdbg.supabase.co';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVwaGxrcmNpZWluZ2d0cGVyZGJnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njg4NDIwNjYsImV4cCI6MjA4NDQxODA2Nn0.9WwX15UrGp4Q06URMih0uJac-eEblJJJYip8x4GSlyQ';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});