import React, { useState, useEffect, useMemo } from 'react';
import {
  Mail,
  Search,
  CheckCircle2,
  MailOpen,
  Reply,
  Trash2,
  X,
  AlertTriangle,
  Clock,
  Save,
} from 'lucide-react';
import { adminFetch } from '../../services/cmsService';
import { useToast } from '../Toast';

interface ContactMessageRow {
  id: number;
  name: string;
  email: string;
  topic: string;
  message: string;
  status: 'new' | 'read' | 'replied' | 'archived';
  adminNotes: string;
  createdAt: string;
}

interface ContactMessagesTabProps {
  onDataChanged?: () => void;
}

export const ContactMessagesTab: React.FC<ContactMessagesTabProps> = ({ onDataChanged }) => {
  const { toast } = useToast();
  const [messages, setMessages] = useState<ContactMessageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'unread' | 'read' | 'replied'>('all');

  const [selectedMessage, setSelectedMessage] = useState<ContactMessageRow | null>(null);
  const [replyNotes, setReplyNotes] = useState('');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ContactMessageRow | null>(null);

  const loadMessages = async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: ContactMessageRow[] }>('/api/admin/messages');
      setMessages(res.items || []);
    } catch (err: any) {
      toast('Load Failed', err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMessages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredMessages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (filter === 'unread' && m.status !== 'new') return false;
      if (filter === 'read' && m.status !== 'read') return false;
      if (filter === 'replied' && m.status !== 'replied') return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.topic.toLowerCase().includes(q) ||
        m.message.toLowerCase().includes(q)
      );
    });
  }, [messages, search, filter]);

  const unreadCount = useMemo(() => messages.filter((m) => m.status === 'new').length, [messages]);

  const updateMessage = async (
    id: number,
    status: ContactMessageRow['status'],
    notes: string,
    toastLabel?: string
  ) => {
    setSavingId(id);
    try {
      await adminFetch(`/api/admin/messages/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminNotes: notes }),
      });
      setMessages((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status, adminNotes: notes } : item))
      );
      if (selectedMessage?.id === id) {
        setSelectedMessage((prev) => (prev ? { ...prev, status, adminNotes: notes } : null));
      }
      if (toastLabel) {
        toast('Message Updated', toastLabel, 'success');
      }
      onDataChanged?.();
    } catch (err: any) {
      toast('Update Failed', err.message, 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleOpenMessage = async (msg: ContactMessageRow) => {
    setSelectedMessage(msg);
    setReplyNotes(msg.adminNotes || '');
    if (msg.status === 'new') {
      await updateMessage(msg.id, 'read', msg.adminNotes || '');
    }
  };

  const handleSaveNotesAndMarkReplied = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMessage) return;
    await updateMessage(
      selectedMessage.id,
      'replied',
      replyNotes.trim(),
      'Reply note saved and message marked as replied.'
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await adminFetch(`/api/admin/messages/${deleteTarget.id}`, { method: 'DELETE' });
      toast('Message Deleted', `Removed message from ${deleteTarget.name}.`, 'info');
      if (selectedMessage?.id === deleteTarget.id) {
        setSelectedMessage(null);
      }
      setDeleteTarget(null);
      await loadMessages();
      onDataChanged?.();
    } catch (err: any) {
      toast('Delete Failed', err.message, 'error');
    }
  };

  if (loading && messages.length === 0) {
    return <div className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800/70 animate-pulse" />;
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: `All (${messages.length})` },
            { id: 'unread', label: `Unread (${unreadCount})` },
            { id: 'read', label: 'Read' },
            { id: 'replied', label: 'Replied' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as typeof filter)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:flex-initial">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sender, email, or topic..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      {/* Messages Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {filteredMessages.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <Mail className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <p className="text-xs text-slate-500">
              {messages.length === 0
                ? 'No contact form messages received yet.'
                : 'No messages match the current search or filter.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {filteredMessages.map((msg) => {
              const isUnread = msg.status === 'new';
              return (
                <div
                  key={msg.id}
                  className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    isUnread ? 'bg-indigo-500/[0.04]' : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenMessage(msg)}
                    className="flex-1 min-w-0 text-left space-y-1"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white">{msg.name}</span>
                      <span className="text-slate-400">({msg.email})</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 text-[10px] font-semibold">
                        {msg.topic}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold capitalize ${
                          msg.status === 'new'
                            ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                            : msg.status === 'replied'
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {msg.status === 'new' ? 'Unread' : msg.status}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 line-clamp-1">{msg.message}</p>
                    <p className="text-[11px] text-slate-400 flex items-center gap-1 tabular-nums">
                      <Clock className="w-3 h-3" />
                      {new Date(msg.createdAt).toLocaleString()}
                    </p>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenMessage(msg)}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 text-[11px] font-semibold whitespace-nowrap shrink-0"
                    >
                      Read
                    </button>
                    <button
                      type="button"
                      disabled={savingId === msg.id}
                      onClick={() =>
                        updateMessage(
                          msg.id,
                          isUnread ? 'read' : 'new',
                          msg.adminNotes || '',
                          isUnread ? 'Marked as read.' : 'Marked as unread.'
                        )
                      }
                      title={isUnread ? 'Mark as Read' : 'Mark as Unread'}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-semibold whitespace-nowrap shrink-0"
                    >
                      {isUnread ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark Read
                        </>
                      ) : (
                        <>
                          <MailOpen className="w-3.5 h-3.5" />
                          Mark Unread
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(msg)}
                      title="Delete message"
                      className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Read & Reply Modal */}
      {selectedMessage && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-2xl text-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {selectedMessage.topic}
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold capitalize ${
                      selectedMessage.status === 'new'
                        ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                        : selectedMessage.status === 'replied'
                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    {selectedMessage.status === 'new' ? 'Unread' : selectedMessage.status}
                  </span>
                </div>
                <p className="text-slate-500 mt-1">
                  From <span className="font-semibold text-slate-700 dark:text-slate-200">{selectedMessage.name}</span>{' '}
                  &lt;{selectedMessage.email}&gt; ·{' '}
                  <span className="tabular-nums">{new Date(selectedMessage.createdAt).toLocaleString()}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMessage(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
              {selectedMessage.message}
            </div>

            <form onSubmit={handleSaveNotesAndMarkReplied} className="space-y-3">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Admin Reply / Follow-up Notes
                </label>
                <textarea
                  rows={3}
                  value={replyNotes}
                  onChange={(e) => setReplyNotes(e.target.value)}
                  placeholder="Record summary of your reply or internal follow-up notes..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateMessage(
                        selectedMessage.id,
                        selectedMessage.status === 'new' ? 'read' : 'new',
                        replyNotes,
                        selectedMessage.status === 'new' ? 'Marked as read.' : 'Marked as unread.'
                      )
                    }
                    className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold whitespace-nowrap"
                  >
                    {selectedMessage.status === 'new' ? 'Mark as Read' : 'Mark as Unread'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(selectedMessage)}
                    className="px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 font-semibold whitespace-nowrap"
                  >
                    Delete
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`mailto:${encodeURIComponent(selectedMessage.email)}?subject=${encodeURIComponent(
                      `Re: ${selectedMessage.topic}`
                    )}`}
                    onClick={() => {
                      if (selectedMessage.status !== 'replied') {
                        void updateMessage(selectedMessage.id, 'replied', replyNotes);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:opacity-90 text-white font-semibold whitespace-nowrap"
                  >
                    <Reply className="w-3.5 h-3.5" />
                    Reply via Email
                  </a>
                  <button
                    type="submit"
                    disabled={savingId === selectedMessage.id}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5" />
                    Save &amp; Mark Replied
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Delete Contact Message?
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Permanently remove the message from{' '}
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {deleteTarget.name}
                  </span>{' '}
                  ({deleteTarget.email})? This cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
              >
                Delete Message
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
