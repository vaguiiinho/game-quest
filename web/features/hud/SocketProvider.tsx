'use client';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { io } from 'socket.io-client';

/** Subconjunto do Socket do socket.io-client usado pela UI (facilita fakes nos testes). */
/* eslint-disable @typescript-eslint/no-explicit-any */
export interface SeasonSocket {
  on(event: string, handler: (...args: any[]) => void): unknown;
  off(event: string, handler: (...args: any[]) => void): unknown;
}
/* eslint-enable @typescript-eslint/no-explicit-any */
export type SocketState = { socket: SeasonSocket | null; connected: boolean };
export const SocketContext = createContext<SocketState>({ socket: null, connected: false });

export function SocketProvider({ seasonId, children }: { seasonId: string; children: ReactNode }) {
  const [state, setState] = useState<SocketState>({ socket: null, connected: false });
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || undefined;
    const socket = io(url, { withCredentials: true, transports: ['websocket', 'polling'] });
    const join = () => {
      socket.emit('season:join', { seasonId });
      setState({ socket, connected: true });
    };
    const drop = () => setState({ socket, connected: false });
    socket.on('connect', join);
    socket.on('disconnect', drop);
    socket.on('connect_error', drop);
    return () => {
      socket.off('connect', join);
      socket.off('disconnect', drop);
      socket.off('connect_error', drop);
      socket.disconnect();
    };
  }, [seasonId]);
  const value = useMemo(() => state, [state]);
  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocketState(): SocketState {
  return useContext(SocketContext);
}

/** Assina um evento Socket.IO do contexto da temporada; handler sempre atualizado via ref. */
export function useSeasonEvent<T>(event: string, handler: (payload: T) => void): void {
  const { socket } = useContext(SocketContext);
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (!socket) return;
    const fn = (p: unknown) => ref.current(p as T);
    socket.on(event, fn);
    return () => {
      socket.off(event, fn);
    };
  }, [socket, event]);
}
