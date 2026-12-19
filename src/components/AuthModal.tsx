import React from 'react';
import { Lock, Shield, X } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { User } from '../types';
import { useLocale } from '../lib/i18n';

interface AuthModalProps {
  open: boolean;
  initialMode: 'login' | 'register' | 'admin';
  onClose: () => void;
  onSuccess: (user: User, token: string) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode,
  onClose,
  onSuccess,
}) => {
  const { t } = useLocale();
  const [mode, setMode] = React.useState<'login' | 'register' | 'admin'>(initialMode);
  const [fullName, setFullName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [requiresAdminSetup, setRequiresAdminSetup] = React.useState(false);
  const [envPasscodeConfigured, setEnvPasscodeConfigured] = React.useState(false);

  React.useEffect(() => {
    setMode(initialMode);
    setError(null);
  }, [initialMode, open]);

  React.useEffect(() => {
    if (!open) return;
    api.auth
      .bootstrapStatus()
      .then((res) => {
        setRequiresAdminSetup(res.requiresAdminSetup);
        setEnvPasscodeConfigured(res.envPasscodeConfigured);
      })
      .catch(() => {
        // ignore silently
      });
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'register') {
        const res = await api.auth.register({ fullName, email, password });
        onSuccess(res.user, res.token);
      } else if (mode === 'admin' && requiresAdminSetup) {
        const res = await api.auth.setupAdmin({ fullName: fullName || t('administrator'), email, password });
        onSuccess(res.user, res.token);
      } else {
        const res = await api.auth.login({ email, password });
        onSuccess(res.user, res.token);
      }
      setPassword('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('authFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-dialog-title"
        className="w-full max-w-md bg-white rounded-lg border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[#075E54] text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {mode === 'admin' ? (
              <Shield className="w-4 h-4 text-[#F59E0B]" />
            ) : (
              <Lock className="w-4 h-4 text-[#F59E0B]" />
            )}
            <h2 id="auth-dialog-title" className="text-base font-bold">
              {mode === 'register'
                ? t('createAccountTitle')
                : mode === 'admin'
                  ? requiresAdminSetup
                    ? t('claimAdminTitle')
                    : t('adminSignInTitle')
                  : t('signInTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="text-slate-400 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 bg-[#F3F4F6] p-1 border-b border-slate-200">
          {(
            [
              { id: 'login', label: t('signIn') },
              { id: 'register', label: t('createAccount') },
              { id: 'admin', label: t('adminAccess') },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMode(tab.id);
                setError(null);
              }}
              className={`h-8 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                mode === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {mode === 'admin' && requiresAdminSetup && (
            <div className="bg-amber-50 border border-amber-200 text-amber-950 text-xs rounded-md p-3 leading-relaxed">
              <strong className="font-semibold">{t('adminSetupHint')}</strong> <span className="font-mono">admin@mercato.local</span>
            </div>
          )}
          {mode === 'admin' && !requiresAdminSetup && envPasscodeConfigured && (
            <div className="bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-md p-3 leading-relaxed">
              {t('adminPasscodeHint')} <span className="font-mono">admin@mercato.local</span>
            </div>
          )}
          {mode === 'admin' && !requiresAdminSetup && !envPasscodeConfigured && (
            <div className="bg-slate-50 border border-slate-200 text-slate-700 text-xs rounded-md p-3 leading-relaxed">
              {t('adminClaimedHint')}
            </div>
          )}

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-md px-3 py-2.5">
              {error}
            </div>
          )}

          {(mode === 'register' || (mode === 'admin' && requiresAdminSetup)) && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">{t('fullName')}</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={mode === 'admin' ? t('administrator') : 'ሚካኤል ተስፋዬ'}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">{t('email')}</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={mode === 'admin' ? 'admin@mercato.local' : 'you@example.com'}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t('password')}{' '}
              {mode === 'admin' && requiresAdminSetup && (
                <span className="text-slate-400 font-normal">{t('minimumPassword')}</span>
              )}
            </label>
            <input
              type="password"
              required
              minLength={mode === 'admin' && requiresAdminSetup ? 8 : 6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-10 bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-60 text-[#075E54] font-semibold text-sm rounded-md transition-colors cursor-pointer"
          >
            {submitting
              ? t('verifying')
              : mode === 'register'
                ? t('createAccount')
                : mode === 'admin' && requiresAdminSetup
                  ? t('claimAdminTitle')
                  : t('signIn')}
          </button>

          <p className="text-[11px] text-slate-500 text-center">
            {t('jwtNote')}
          </p>
        </form>
      </div>
    </div>
  );
};
