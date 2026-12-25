import React from 'react';
import { CheckCheck, Lock, Mail, RefreshCw, Search } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { useLocale } from '../lib/i18n';
import { NotificationEmail, User } from '../types';

interface MailpitInboxViewProps {
  user: User | null;
  refreshTrigger: number;
  onUnreadChange: (count: number) => void;
  onOpenAuth: (mode?: 'login' | 'register' | 'admin') => void;
}

export const MailpitInboxView: React.FC<MailpitInboxViewProps> = ({
  user,
  refreshTrigger,
  onUnreadChange,
  onOpenAuth,
}) => {
  const { t, eventLabel, date } = useLocale();
  const [messages, setMessages] = React.useState<NotificationEmail[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [eventType, setEventType] = React.useState('ALL');
  const [search, setSearch] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadMessages = React.useCallback(async () => {
    if (!user) {
      setMessages([]);
      setSelectedId(null);
      onUnreadChange(0);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.notifications.messages({ eventType, search });
      setMessages(res.messages);
      onUnreadChange(res.unreadCount);
      if (res.messages.length > 0 && !res.messages.some((m) => m.id === selectedId)) {
        setSelectedId(res.messages[0].id);
      } else if (res.messages.length === 0) {
        setSelectedId(null);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('networkError'));
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, [user, eventType, search, selectedId, onUnreadChange, t]);

  React.useEffect(() => {
    loadMessages();
  }, [loadMessages, refreshTrigger]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <Lock className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-slate-900">{t('signInInbox')}</h1>
        <p className="text-sm text-slate-600 mt-2 mb-6">
          {t('signInInboxBody')}
        </p>
        <button
          type="button"
          onClick={() => onOpenAuth('login')}
          className="bg-[#F59E0B] hover:bg-[#D97706] text-[#075E54] text-sm font-semibold px-6 py-2.5 rounded-md cursor-pointer"
        >
          {t('signIn')}
        </button>
      </div>
    );
  }

  const handleSelect = async (msg: NotificationEmail) => {
    setSelectedId(msg.id);
    if (!msg.isRead) {
      try {
        await api.notifications.markRead(msg.id);
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, isRead: true } : m)),
        );
        onUnreadChange(Math.max(0, messages.filter((m) => !m.isRead && m.id !== msg.id).length));
      } catch (err) {
        setError(err instanceof ApiError ? err.message : t('networkError'));
      }
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.notifications.markAllRead();
      setMessages((prev) => prev.map((m) => ({ ...m, isRead: true })));
      onUnreadChange(0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('networkError'));
    }
  };

  const selected = messages.find((m) => m.id === selectedId) ?? null;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('inboxTitle')}</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('inboxPrivate', { email: user.email })}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {messages.some((m) => !m.isRead) && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>{t('markAllRead')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadMessages}
            className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium bg-[#075E54] text-white rounded-md hover:bg-[#128C7E] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t('refresh')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-md px-4 py-3">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 bg-slate-200/70 p-1 rounded-md">
          {[
            'ALL',
            'ORDER_CONFIRMED',
            'PAYMENT_FAILED',
            'ORDER_PROCESSING',
            'ORDER_SHIPPED',
            'ORDER_DELIVERED',
            'ORDER_CANCELLED',
          ].map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setEventType(id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                eventType === id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {eventLabel(id)}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchInbox')}
            className="w-full h-9 pl-8 pr-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#F59E0B]"
          />
        </div>
      </div>

      {/* Split Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-lg overflow-hidden min-h-[520px]">
        {/* Message List */}
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
          {messages.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              {t('noEmails', { email: user.email })}
            </div>
          ) : (
            messages.map((msg) => {
              const isSelected = msg.id === selectedId;
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => handleSelect(msg)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#F0F7F9]' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className={!msg.isRead ? 'font-bold text-[#007185]' : ''}>
                      {eventLabel(msg.eventType)}
                    </span>
                    <span className="tabular-nums">
                      {date(msg.createdAt, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div
                    className={`text-sm mt-1 truncate ${
                      !msg.isRead ? 'font-bold text-slate-900' : 'font-medium text-slate-800'
                    }`}
                  >
                    {msg.subject}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 truncate">
                    {t('to')}: {msg.recipientEmail}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Message Preview */}
        <div className="lg:col-span-7 p-6 flex flex-col">
          {selected ? (
            <>
              <div className="border-b border-slate-200 pb-4 mb-5">
                <div className="text-xs font-medium text-[#007185] mb-1">
                  {eventLabel(selected.eventType)} · {selected.orderNumber || t('system')}
                </div>
                <h2 className="text-xl font-bold text-slate-900">{selected.subject}</h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 mt-4 text-xs text-slate-600">
                  <div>
                    <dt className="inline font-semibold text-slate-700">{t('from')}: </dt>
                    <dd className="inline font-mono">{selected.senderEmail}</dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold text-slate-700">{t('to')}: </dt>
                    <dd className="inline font-mono">{selected.recipientEmail}</dd>
                  </div>
                  <div>
                    <dt className="inline font-semibold text-slate-700">{t('received')}: </dt>
                    <dd className="inline tabular-nums">
                      {date(selected.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}
                    </dd>
                  </div>
                  <div className="truncate">
                    <dt className="inline font-semibold text-slate-700">{t('messageId')}: </dt>
                    <dd className="inline font-mono">{selected.messageId}</dd>
                  </div>
                </dl>
              </div>

              <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 leading-relaxed flex-1">
                {selected.bodyText}
              </pre>
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 py-16">
              <Mail className="w-10 h-10 mb-2" />
              <p className="text-sm">{t('selectEmail')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
