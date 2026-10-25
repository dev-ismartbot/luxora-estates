'use client';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { auth, apiBase, useAuth } from './auth-provider';
import { createChatStore, emptyChatSnapshot } from '../lib/chat-store';
import { createChatRequest } from '../lib/chat-stream';

type Store = ReturnType<typeof createChatStore>;
const Context = createContext<{ store: Store; state: ReturnType<Store['getSnapshot']> } | null>(
  null,
);
export function ChatProvider({ children }: { children: ReactNode }) {
  const { session, ready } = useAuth();
  const [store] = useState(() =>
    createChatStore({
      storage: () => window.sessionStorage,
      transport: 'first-party',
      // A context-token 401 must not use the general auth client's redirect/logout path.
      request: createChatRequest({
        baseUrl: apiBase,
        endpoint: '/api/chat',
        getSession: auth.getSnapshot,
        refresh: auth.refresh,
      }),
    }),
  );
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    () => emptyChatSnapshot,
  );
  const owner = ready ? (session?.user.id ?? 'visitor') : null;
  useEffect(() => {
    if (owner) store.setOwner(owner);
  }, [owner, store]);
  useEffect(() => () => store.stop(), [store]);
  return (
    <Context.Provider
      value={{ store, state: owner === snapshot.owner ? snapshot : emptyChatSnapshot }}
    >
      {children}
    </Context.Provider>
  );
}
export function useChat() {
  const context = useContext(Context);
  if (!context) throw new Error('ChatProvider is missing.');
  return context;
}
