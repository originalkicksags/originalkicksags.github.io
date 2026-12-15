import { AlertCircle, Lock } from 'lucide-react';
import { ALLOWED_USER_EMAIL } from '../utils/ledger';

interface LoginScreenProps {
  loading: boolean;
  error: string | null;
  onSignIn: () => void;
}

export function LoginScreen({ loading, error, onSignIn }: LoginScreenProps) {
  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center p-6">
      <main className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 space-y-6">
        <div className="space-y-2">
          <p className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Original Kicks
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            Control de ventas, abonos y saldos por cliente. Inicia sesión con la cuenta autorizada de la tienda para acceder.
          </p>
        </div>

        <div className="py-3 px-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center gap-3">
          <Lock className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
          <div className="min-w-0 text-xs">
            <p className="text-slate-500">Acceso privado exclusivo</p>
            <p className="font-mono text-slate-800 truncate mt-0.5">{ALLOWED_USER_EMAIL}</p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={loading}
          onClick={onSignIn}
          className="w-full inline-flex items-center justify-center gap-3 px-4 py-3 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
            />
          </svg>
          {loading ? 'Conectando con Google...' : 'Iniciar sesión con Google'}
        </button>

        <p className="text-xs text-slate-500 text-center">
          Tus ventas, clientes y abonos se guardan de forma segura en la nube.
        </p>
      </main>
    </div>
  );
}
