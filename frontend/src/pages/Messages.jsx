import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCheck, ChevronLeft, MessageCircle, Search, Send } from 'lucide-react';
import { api } from '../lib/api';
import { useSocket } from '../lib/socket';
import { chatStamp, formatDate, formatTime } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Avatar, EmptyState, ErrorState, RoleBadge, Spinner } from '../components/ui';

function ConversationList({ activeId }) {
  const { t, i18n } = useTranslation();
  const query = useQuery({ queryKey: ['conversations'], queryFn: () => api.get('/api/messages/conversations') });

  if (query.isPending) {
    return (
      <div className="space-y-2 p-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-16" />
        ))}
      </div>
    );
  }
  if (query.isError) return <div className="p-3"><ErrorState error={query.error} onRetry={query.refetch} /></div>;
  if (!query.data.length) {
    return (
      <EmptyState
        icon={MessageCircle}
        title={t('chat.empty')}
        text={t('chat.emptyText')}
        action={
          <Link to="/guiders" className="btn btn-primary">
            <Search className="h-4 w-4" aria-hidden="true" /> {t('chat.findGuider')}
          </Link>
        }
      />
    );
  }
  return (
    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
      {query.data.map((c) => {
        const active = String(c.peer_id) === String(activeId);
        return (
          <li key={c.peer_id}>
            <Link
              to={`/messages/${c.peer_id}`}
              aria-current={active ? 'page' : undefined}
              className={`flex items-center gap-3 px-4 py-3 transition ${active ? 'bg-primary-50 dark:bg-primary-500/10' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'}`}
            >
              <Avatar name={c.name} photo={c.photo} size="h-11 w-11 text-sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate font-semibold text-slate-900 dark:text-white">{c.name}</p>
                  <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{chatStamp(c.last_at, i18n.language)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className={`truncate text-sm ${c.unread ? 'font-medium text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400'}`}>
                    {c.last_from_me && `${t('chat.you')}: `}
                    {c.last_message}
                  </p>
                  {c.unread > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-700 px-1.5 text-[11px] font-semibold text-white">
                      <span aria-hidden="true">{c.unread}</span>
                      <span className="sr-only">{t('nav.unread', { count: c.unread })}</span>
                    </span>
                  )}
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Conversation({ peerId }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState('');
  const bottomRef = useRef(null);
  const socket = useSocket();
  const key = ['chat', peerId];

  const chat = useQuery({ queryKey: key, queryFn: () => api.get(`/api/messages/${peerId}`) });
  const messages = chat.data?.messages;

  const markRead = useMutation({
    mutationFn: () => api.put(`/api/messages/${peerId}/read`),
    onSuccess: (res) => {
      if (res.updated) {
        queryClient.invalidateQueries({ queryKey: ['conversations'] });
        queryClient.invalidateQueries({ queryKey: ['me'] });
      }
    },
  });
  const unreadFromPeer = messages?.some((m) => m.sender_id === Number(peerId) && !m.is_read);
  const { mutate: markAsRead } = markRead;
  useEffect(() => {
    if (unreadFromPeer) markAsRead();
  }, [unreadFromPeer, markAsRead]);

  // Live updates: new messages in this conversation, and read receipts from the other person.
  useEffect(() => {
    if (!socket) return undefined;
    const chatKey = ['chat', peerId];
    const peer = Number(peerId);
    const onNew = (m) => {
      if (![m.sender_id, m.receiver_id].includes(peer)) return;
      queryClient.setQueryData(chatKey, (old) =>
        old && !old.messages.some((x) => x.id === m.id) ? { ...old, canMessage: true, messages: [...old.messages, m] } : old,
      );
    };
    const onRead = ({ reader_id: readerId }) => {
      if (readerId !== peer) return;
      queryClient.setQueryData(chatKey, (old) => old && { ...old, messages: old.messages.map((m) => (m.sender_id === user.id ? { ...m, is_read: true } : m)) });
    };
    socket.on('message:new', onNew);
    socket.on('message:read', onRead);
    return () => {
      socket.off('message:new', onNew);
      socket.off('message:read', onRead);
    };
  }, [socket, peerId, user.id, queryClient]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [messages?.length]);

  const send = useMutation({
    mutationFn: (content) => api.post('/api/messages', { receiver_id: Number(peerId), content }),
    onSuccess: (m) => {
      setDraft('');
      queryClient.setQueryData(key, (old) => (old && !old.messages.some((x) => x.id === m.id) ? { ...old, messages: [...old.messages, m] } : old));
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    },
    onError: (err) => toast.error(err.message),
  });

  if (chat.isPending) return <div className="flex flex-1 items-center justify-center"><Spinner /></div>;
  if (chat.isError) return <div className="p-6"><ErrorState error={chat.error} onRetry={chat.refetch} /></div>;
  const { peer, canMessage } = chat.data;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <Link to="/messages" className="btn btn-ghost -ml-2 p-2 md:hidden" aria-label={t('chat.back')}>
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <Avatar name={peer.name} photo={peer.photo} />
        <div className="min-w-0">
          <h2 className="truncate text-base font-semibold">{peer.name}</h2>
          <RoleBadge role={peer.role} />
        </div>
        {['guider', 'tutor'].includes(peer.role) && (
          <Link to={`/${peer.role}s/${peer.id}`} className="link ml-auto text-sm">
            {t('directory.viewProfile')}
          </Link>
        )}
      </div>

      <ol className="flex-1 space-y-2 overflow-y-auto bg-slate-50 px-4 py-4 dark:bg-slate-950/40" aria-live="polite" aria-label={t('chat.title')}>
        {messages.map((m, i) => {
          const mine = m.sender_id === user.id;
          const day = new Date(m.created_at).toDateString();
          const newDay = i === 0 || new Date(messages[i - 1].created_at).toDateString() !== day;
          return (
            <Fragment key={m.id}>
              {newDay && (
                <li className="flex justify-center py-1" aria-hidden="true">
                  <span className="rounded-full bg-white px-3 py-0.5 text-xs text-slate-500 shadow-sm dark:bg-slate-800 dark:text-slate-400">
                    {formatDate(m.created_at, i18n.language)}
                  </span>
                </li>
              )}
            <li className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${
                  mine ? 'rounded-br-md bg-primary-600 text-white' : 'rounded-bl-md bg-white text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                }`}
              >
                <p className="break-words whitespace-pre-wrap">{m.content}</p>
                <p className={`mt-1 flex items-center justify-end gap-1 text-[11px] ${mine ? 'text-primary-100' : 'text-slate-500 dark:text-slate-400'}`}>
                  {formatTime(m.created_at, i18n.language)}
                  {mine &&
                    (m.is_read ? (
                      <CheckCheck className="h-3.5 w-3.5" aria-label={t('chat.read')} />
                    ) : (
                      <Check className="h-3.5 w-3.5" aria-label={t('chat.sent')} />
                    ))}
                </p>
              </div>
            </li>
            </Fragment>
          );
        })}
        <li ref={bottomRef} aria-hidden="true" />
      </ol>

      {canMessage ? (
        <form
          className="flex items-end gap-2 border-t border-slate-100 p-3 dark:border-slate-800"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) send.mutate(draft.trim());
          }}
        >
          <label htmlFor="chat-input" className="sr-only">
            {t('chat.placeholder')}
          </label>
          <textarea
            id="chat-input"
            rows={1}
            maxLength={2000}
            className="input max-h-32 min-h-[44px] resize-none"
            placeholder={t('chat.placeholder')}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form.requestSubmit();
              }
            }}
          />
          <button type="submit" className="btn btn-primary h-11 px-3.5" disabled={send.isPending || !draft.trim()} aria-label={t('chat.send')}>
            {send.isPending ? <Spinner className="h-4 w-4" /> : <Send className="h-4 w-4" />}
          </button>
        </form>
      ) : (
        <p className="border-t border-slate-100 p-4 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">{t('chat.replyOnly')}</p>
      )}
    </div>
  );
}

export default function Messages() {
  const { t } = useTranslation();
  const { peerId } = useParams();
  return (
    <div className="mx-auto max-w-6xl px-0 py-0 sm:px-6 sm:py-8">
      <div className="hidden sm:block">
        <h1 className="text-2xl font-bold sm:text-3xl">{t('chat.title')}</h1>
        <p className="mt-1 mb-6 text-slate-600 dark:text-slate-400">{t('chat.subtitle')}</p>
      </div>
      <div className="card flex h-[calc(100dvh-4rem)] overflow-hidden rounded-none border-x-0 sm:h-[70vh] sm:rounded-card sm:border-x">
        <aside className={`w-full shrink-0 overflow-y-auto border-slate-100 md:block md:w-80 md:border-r dark:border-slate-800 ${peerId ? 'hidden' : 'block'}`}>
          <h1 className="px-4 pt-4 pb-2 text-xl font-bold sm:hidden">{t('chat.title')}</h1>
          <ConversationList activeId={peerId} />
        </aside>
        <section className={`min-w-0 flex-1 flex-col ${peerId ? 'flex' : 'hidden md:flex'}`}>
          {peerId ? (
            <Conversation key={peerId} peerId={peerId} />
          ) : (
            <div className="flex flex-1 items-center justify-center">
              <EmptyState icon={MessageCircle} title={t('chat.select')} />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
