import { supabase, isConfigured } from './supabase-config.js';

export async function requireAuth() {
  if (!isConfigured) {
    return { configured: false, user: null, profile: null };
  }

  const { data: { session }, error } = await supabase.auth.getSession();
  if (error || !session) {
    window.location.href = 'login.html';
    return null;
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, full_name, email, role')
    .eq('id', session.user.id)
    .maybeSingle();

  return {
    configured: true,
    user: session.user,
    profile: profile || {
      id: session.user.id,
      full_name: session.user.email?.split('@')[0] || 'Pengguna',
      email: session.user.email,
      role: 'staff',
    },
  };
}

export async function signOut() {
  if (supabase) {
    await supabase.auth.signOut();
  }
  window.location.href = 'login.html';
}
