import { apiFetch } from './client';
export function openSession(terminalId, openingCash) {
    return apiFetch('/cash-sessions', {
        method: 'POST',
        body: JSON.stringify({ terminalId, openingCash }),
    });
}
export function getCurrentSession(terminalId) {
    return apiFetch(`/cash-sessions/current?terminalId=${terminalId}`);
}
export function closeSession(sessionId, closingCash) {
    return apiFetch(`/cash-sessions/${sessionId}/close`, {
        method: 'POST',
        body: JSON.stringify({ closingCash }),
    });
}
export function createSale(payload) {
    return apiFetch('/sales', {
        method: 'POST',
        body: JSON.stringify(payload),
    });
}
export function listSales(cashSessionId, page = 1) {
    const qs = new URLSearchParams({ page: String(page), limit: '50' });
    if (cashSessionId)
        qs.set('cashSessionId', cashSessionId);
    return apiFetch(`/sales?${qs}`);
}
export function getSale(id) {
    return apiFetch(`/sales/${id}`);
}
export function voidSale(id) {
    return apiFetch(`/sales/${id}/void`, { method: 'POST' });
}
