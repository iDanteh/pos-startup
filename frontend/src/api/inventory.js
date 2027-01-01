import { apiFetch } from './client';
export function listStock(warehouseId, belowMinOnly) {
    const qs = new URLSearchParams();
    if (warehouseId)
        qs.set('warehouseId', warehouseId);
    if (belowMinOnly)
        qs.set('belowMinOnly', 'true');
    return apiFetch(`/inventory?${qs}`);
}
export function listWarehouses() {
    return apiFetch('/inventory/warehouses');
}
export function adjustStock(payload) {
    return apiFetch('/inventory/adjust', { method: 'POST', body: JSON.stringify(payload) });
}
