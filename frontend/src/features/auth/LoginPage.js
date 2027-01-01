import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Store } from 'lucide-react';
import { login as apiLogin } from '@/api/auth';
import { useAuthStore } from './authStore';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Field } from '@/components/ui/Field';
export function LoginPage() {
    const navigate = useNavigate();
    const storeLogin = useAuthStore(s => s.login);
    const [slug, setSlug] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const res = await apiLogin(slug.trim(), email.trim(), password);
            storeLogin(res.accessToken, {
                tenantId: res.tenantId,
                userId: res.userId,
                name: res.userName,
                permissions: res.permissions,
            });
            navigate('/pos', { replace: true });
        }
        catch (err) {
            setError(err instanceof Error ? err.message : 'Error al iniciar sesión');
        }
        finally {
            setLoading(false);
        }
    }
    return (_jsx("div", { className: "flex min-h-screen items-center justify-center bg-shell px-4", children: _jsxs("div", { className: "w-full max-w-sm", children: [_jsxs("div", { className: "mb-8 flex flex-col items-center gap-3", children: [_jsx("div", { className: "flex size-12 items-center justify-center rounded-20 bg-neutral-900", children: _jsx(Store, { className: "size-6 text-accent" }) }), _jsxs("div", { className: "text-center", children: [_jsx("h1", { className: "text-heading-24 font-semibold text-fg", children: "Bienvenido" }), _jsx("p", { className: "text-body-14 text-fg-secondary", children: "Ingresa a tu sistema POS" })] })] }), _jsxs("form", { onSubmit: handleSubmit, className: "rounded-20 bg-card p-6 shadow-raised-8 border border-line space-y-4", children: [_jsx(Field, { label: "Negocio (slug)", required: true, children: _jsx(Input, { type: "text", placeholder: "mi-tienda", value: slug, onChange: e => setSlug(e.target.value), autoComplete: "organization", required: true }) }), _jsx(Field, { label: "Correo electr\u00F3nico", required: true, children: _jsx(Input, { type: "email", placeholder: "cajero@negocio.com", value: email, onChange: e => setEmail(e.target.value), autoComplete: "email", required: true }) }), _jsx(Field, { label: "Contrase\u00F1a", required: true, children: _jsx(Input, { type: "password", placeholder: "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022", value: password, onChange: e => setPassword(e.target.value), autoComplete: "current-password", required: true }) }), error && (_jsx("p", { className: "rounded-12 bg-danger-tint px-3 py-2 text-small-13 text-danger-text border border-danger-border", children: error })), _jsx(Button, { type: "submit", fullWidth: true, loading: loading, size: "lg", className: "mt-2", children: "Iniciar sesi\u00F3n" })] }), _jsx("p", { className: "mt-4 text-center text-small-12 text-fg-tertiary", children: "Sistema POS \u2022 v0.1.0" })] }) }));
}
