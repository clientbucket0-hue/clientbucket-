import { supabase } from '../supabaceClient.js';

export type PostLoginRoute = '/admin' | '/';

type ProfileRoleRow = {
  role: string | null;
};

export async function getUserRole(userId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle<ProfileRoleRow>();

  if (error) {
    console.error('Failed to fetch user role from public.profiles:', error.message);
    return null;
  }

  return data?.role ?? null;
}

export async function getPostLoginRoute(
  fallbackRoute: PostLoginRoute = '/'
): Promise<PostLoginRoute> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return fallbackRoute;
  }

  const role = await getUserRole(data.user.id);
  return role === 'admin' ? '/admin' : '/';
}
