"use client";

import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/requestFormat";
import type { Message, MessageThread as Thread } from "@/lib/types";
import { FormMessage } from "@/components/FormMessage";

const POLL_MS = 5000;

interface MessageThreadProps {
  proposalId: number;
  currentUserId: number;
  // "Paul T." côté client, "le client" côté prestataire
  otherName: string;
  // Messages non lus (pour le badge, et pour ouvrir le fil d'office)
  unread: number;
  // Ouvert d'office (arrivée depuis la page "Messages")
  defaultOpen?: boolean;
}

// Discussion privée entre le client et le prestataire d'une proposition.
// Chargée seulement à l'ouverture, puis relue toutes les 5 s tant qu'elle est ouverte et l'onglet visible
export function MessageThread({ proposalId, currentUserId, otherName, unread, defaultOpen = false }: MessageThreadProps) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen || unread > 0);
  const [thread, setThread] = useState<Thread>();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const listRef = useRef<HTMLOListElement>(null);
  // Des messages non lus à l'ouverture : une fois lus, on rafraîchit les compteurs de la page et du menu
  const refreshCounters = useRef(unread > 0);

  useEffect(() => {
    if (!open) return;
    let active = true; // ignore les réponses arrivées après fermeture du fil

    const load = () =>
      apiFetch<Thread>(`/proposals/${proposalId}/messages`).then(
        (data) => {
          if (!active) return;
          setThread(data);
          setError(undefined);
          if (refreshCounters.current) {
            refreshCounters.current = false;
            router.refresh();
          }
        },
        (e) => {
          if (active) setError(e instanceof ApiError ? e.message : "Impossible de charger la discussion");
        },
      );

    load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [open, proposalId, router]);

  // Toujours afficher le dernier message
  const count = thread?.messages.length ?? 0;
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [count]);

  async function send(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const content = draft.trim();
    if (!content || sending) return;

    setSending(true);
    setError(undefined);
    try {
      const { message } = await apiFetch<{ message: Message }>(`/proposals/${proposalId}/messages`, {
        method: "POST",
        body: JSON.stringify({ content }),
      });
      setThread((t) => (t ? { ...t, messages: [...t.messages, message] } : t));
      setDraft("");
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, "Une erreur est survenue");
      if (err.status === 401) router.replace("/login");
      setError(err.errors?.content?.[0] ?? err.message);
      // 409 : la conversation vient d'être fermée (proposition refusée...) → on relit canWrite
      if (err.status === 409) {
        apiFetch<Thread>(`/proposals/${proposalId}/messages`).then(setThread, () => {});
      }
    } finally {
      setSending(false);
    }
  }

  // Entrée envoie, Maj+Entrée va à la ligne
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  }

  return (
    <div id={`discussion-${proposalId}`} className="mt-4 border-t border-brand-100 pt-3 dark:border-brand-800/60">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-center gap-2 text-sm font-medium text-brand-700 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
      >
        <span aria-hidden="true">{open ? "▾" : "▸"}</span>
        Discussion avec {otherName}
        {unread > 0 && (
          <span className="rounded-full bg-accent-400 px-2 py-0.5 text-xs font-semibold text-zinc-900">
            {unread} {unread > 1 ? "nouveaux" : "nouveau"}
          </span>
        )}
      </button>

      {open && (
        <div className="mt-3 flex flex-col gap-3">
          {thread === undefined && !error && <p className="text-sm text-zinc-500">Chargement…</p>}

          {thread && (
            <>
              {thread.messages.length === 0 ? (
                <p className="rounded-xl bg-brand-50/70 px-4 py-3 text-sm text-zinc-600 dark:bg-brand-950/40 dark:text-brand-100/70">
                  Aucun message pour le moment. Posez vos questions ici : seuls vous deux voyez cette discussion.
                </p>
              ) : (
                <ol
                  ref={listRef}
                  aria-label={`Messages avec ${otherName}`}
                  className="flex max-h-80 flex-col gap-2 overflow-y-auto rounded-xl bg-brand-50/70 p-3 dark:bg-brand-950/40"
                >
                  {thread.messages.map((m) => {
                    const mine = m.senderId === currentUserId;
                    return (
                      <li
                        key={m.id}
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                          mine
                            ? "self-end rounded-br-sm bg-brand-600 text-white dark:bg-brand-500 dark:text-brand-950"
                            : "self-start rounded-bl-sm border border-brand-100 bg-white dark:border-brand-800/60 dark:bg-brand-900/60"
                        }`}
                      >
                        <p className="break-words whitespace-pre-line">{m.content}</p>
                        <p className={`mt-1 text-[11px] ${mine ? "text-white/75 dark:text-brand-950/70" : "text-zinc-500"}`}>
                          {mine ? "Vous" : otherName} · {formatDateTime(m.createdAt)}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              )}

              {thread.canWrite ? (
                <form onSubmit={send} className="flex items-end gap-2">
                  <label htmlFor={`message-${proposalId}`} className="sr-only">
                    Votre message
                  </label>
                  <textarea
                    id={`message-${proposalId}`}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={onKeyDown}
                    rows={2}
                    maxLength={2000}
                    placeholder="Écrire un message… (Entrée pour envoyer)"
                    className="min-h-11 flex-1 resize-y rounded-lg border border-brand-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 dark:border-brand-700/60 dark:bg-brand-950/60 dark:focus:border-brand-400 dark:focus:ring-brand-400/20"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="h-11 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white transition hover:bg-brand-700 disabled:opacity-50 dark:bg-brand-500 dark:text-brand-950 dark:hover:bg-brand-400"
                  >
                    {sending ? "Envoi…" : "Envoyer"}
                  </button>
                </form>
              ) : (
                <p className="text-sm text-zinc-500">
                  Discussion fermée : la proposition n&apos;est plus en cours. Les messages restent consultables.
                </p>
              )}
            </>
          )}

          <FormMessage message={error} />
        </div>
      )}
    </div>
  );
}
