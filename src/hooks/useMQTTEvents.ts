"use client";

import { useEffect, useRef } from "react";

type EventCallback = (data: any) => void;

class SSEManager {
  private source: EventSource | null = null;
  private listeners: Map<string, Set<EventCallback>> = new Map();
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private reconnectDelay = 2000;
  private readonly maxReconnectDelay = 30000;

  constructor() {
    this.connect();
  }

  private connect() {
    if (this.source) {
      try {
        this.source.close();
      } catch {
        // ignore
      }
    }

    this.source = new EventSource("/api/events");

    this.source.onopen = () => {
      this.reconnectDelay = 2000;
    };

    this.source.onmessage = (event: MessageEvent) => {
      try {
        const payload = JSON.parse(event.data);
        const { type, data } = payload;
        if (type && this.listeners.has(type)) {
          this.listeners.get(type)!.forEach((cb) => cb(data));
        }
      } catch {
        // Ignore malformed frame
      }
    };

    this.source.onerror = () => {
      this.source?.close();
      this.source = null;
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect() {
    if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);
    this.reconnectTimeout = setTimeout(() => {
      this.reconnectDelay = Math.min(
        this.reconnectDelay * 2,
        this.maxReconnectDelay
      );
      this.connect();
    }, this.reconnectDelay);
  }

  public subscribe(event: string, callback: EventCallback): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(callback);

    return () => {
      this.listeners.get(event)?.delete(callback);
    };
  }
}

let sseManager: SSEManager | null = null;

function getSSEManager(): SSEManager | null {
  if (typeof window === "undefined") return null;
  if (!sseManager) sseManager = new SSEManager();
  return sseManager;
}

export function useMQTTEvents(event: string, callback: EventCallback) {
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    const manager = getSSEManager();
    if (!manager) return;

    const unsubscribe = manager.subscribe(event, (data) => {
      callbackRef.current(data);
    });

    return () => unsubscribe();
  }, [event]);
}

export default useMQTTEvents;
