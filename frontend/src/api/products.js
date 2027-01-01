import { apiFetch } from './client';
export function listProducts(params) {
    const qs = new URLSearchParams();
    if (params.search)
        qs.set('search', params.search);
    if (params.categoryId)
        qs.set('categoryId', params.categoryId);
    if (params.page)
        qs.set('page', String(params.page));
    if (params.limit)
        qs.set('limit', String(params.limit));
    return apiFetch(`/products?${qs}`);
}
export function listCategories() {
    return apiFetch('/categories');
}
export function createProduct(data) {
    return apiFetch('/products', {
        method: 'POST',
        body: JSON.stringify(data),
    });
}
export function updateProduct(id, data) {
    return apiFetch(`/products/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
    });
}
