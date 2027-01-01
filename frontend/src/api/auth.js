import { apiFetch } from './client';
export function login(slug, email, password) {
    return apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ slug, email, password }),
    });
}
