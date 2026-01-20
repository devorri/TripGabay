import { supabase } from './supabase';

/**
 * TripGabay Role Switcher
 * This function identifies if the logged-in user is a:
 * 1. customer (Passenger)
 * 2. driver (Tricycle Operator)
 * 3. admin (System Manager)
 */
export async function getUserRole() {
  try {
    // 1. Get the current authenticated user session from Supabase Auth
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      console.log("TripGabay: No active user session.");
      return null;
    }

    // 2. Query the custom 'profiles' table to get the assigned role
    const { data, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (error) {
      console.error("TripGabay: Error fetching profile role ->", error.message);
      return null;
    }

    // Returns the string: 'customer', 'driver', or 'admin'
    return data?.role;
    
  } catch (err) {
    console.error("TripGabay: Unexpected error in useRole system ->", err);
    return null;
  }
}