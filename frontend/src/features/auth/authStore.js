import { create } from 'zustand';
import { persist } from 'zustand/middleware';
export const useAuthStore = create()(persist((set, get) => ({
    token: null,
    user: null,
    login(token, user) {
        localStorage.setItem('pos_token', token);
        set({ token, user });
    },
    logout() {
        localStorage.removeItem('pos_token');
        set({ token: null, user: null });
    },
    hasPermission(permission) {
        return get().user?.permissions.includes(permission) ?? false;
    },
}), {
    name: 'pos_auth',
    // Solo persistir el user; el token va en localStorage para los headers
    partialize: (s) => ({ user: s.user }),
}));
