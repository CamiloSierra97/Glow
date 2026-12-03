import { supabaseApi } from '../lib/supabaseApi';

const TOKEN_KEY = 'sb_access_token';
const REFRESH_TOKEN_KEY = 'sb_refresh_token';
const USER_KEY = 'sb_user_profile';

export const getCurrentProfile = () => {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const isAuthenticated = () => {
  const token = localStorage.getItem(TOKEN_KEY);
  const profile = getCurrentProfile();
  return Boolean(token && profile && profile.active !== false);
};

export const fetchUserProfile = async (userId, fallbackEmail = '') => {
  const { data } = await supabaseApi.get('/rest/v1/profiles', {
    params: {
      id: `eq.${userId}`,
      select: 'id,full_name,role,active,created_at',
      limit: 1,
    },
  });

  const profile = data?.[0];

  if (!profile) {
    throw new Error('Tu usuario está autenticado, pero no tiene un perfil creado en profiles.');
  }

  if (!profile.active) {
    throw new Error('Tu perfil está inactivo. Contacta al administrador.');
  }

  return {
    id: profile.id,
    email: fallbackEmail,
    full_name: profile.full_name || fallbackEmail.split('@')[0],
    role: profile.role || 'staff',
    active: profile.active,
  };
};

export const loginWithEmail = async (email, password) => {
  // Limpia sesión previa antes de intentar un nuevo login
  logout();

  const { data } = await supabaseApi.post(
    '/auth/v1/token?grant_type=password',
    { email, password }
  );

  const userId = data?.user?.id;
  const userEmail = data?.user?.email || email;

  if (!data?.access_token || !userId) {
    throw new Error('No se recibió una sesión válida desde Supabase.');
  }

  // Guardamos el token primero para que el interceptor de Axios lo use al pedir /profiles
  localStorage.setItem(TOKEN_KEY, data.access_token);
  if (data.refresh_token) {
    localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh_token);
  }

  try {
    const profile = await fetchUserProfile(userId, userEmail);
    localStorage.setItem(USER_KEY, JSON.stringify(profile));
    return { session: data, profile };
  } catch (profileError) {
    // Si falla la validación en profiles, limpiamos el token para no dejar sesión a medias
    logout();
    throw profileError;
  }
};

export const logout = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};