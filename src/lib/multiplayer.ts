import type { FighterColorId } from '../game/types';
import type {
  ClientToServerMessage,
  OnlineMatchEvent,
  OnlineMatchSnapshot,
  OnlineMode,
  OnlinePlayerInputPayload,
  OnlineRoomPublicState,
  PublicRoomSummary,
  ServerToClientMessage,
} from '../shared/multiplayer-types';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export interface OnlineClientHandlers {
  onStatusChange: (status: ConnectionStatus) => void;
  onWelcome: (clientId: string) => void;
  onRoomChange: (room: OnlineRoomPublicState | null) => void;
  onLatency: (ms: number) => void;
  onError: (message: string) => void;
  onMatchSnapshot: (snapshot: OnlineMatchSnapshot) => void;
  onMatchEvents: (events: OnlineMatchEvent[]) => void;
}

export async function fetchPublicRooms(): Promise<PublicRoomSummary[]> {
  const res = await fetch('/api/rooms');
  if (!res.ok) {
    throw new Error('Unable to load public rooms.');
  }
  const data = (await res.json()) as { rooms?: PublicRoomSummary[] };
  return Array.isArray(data.rooms) ? data.rooms : [];
}

export class OnlineClient {
  private handlers: OnlineClientHandlers;
  private ws: WebSocket | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private closedManually = false;

  constructor(handlers: OnlineClientHandlers) {
    this.handlers = handlers;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.closedManually = false;
    this.handlers.onStatusChange('connecting');

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/multiplayer`);
    this.ws = ws;

    ws.onopen = () => {
      this.handlers.onStatusChange('connected');
      this.send({ type: 'ping', clientTime: Date.now() });
      if (this.pingTimer) clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.send({ type: 'ping', clientTime: Date.now() });
        }
      }, 3000);
    };

    ws.onmessage = (evt) => {
      let msg: ServerToClientMessage;
      try {
        msg = JSON.parse(String(evt.data)) as ServerToClientMessage;
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      switch (msg.type) {
        case 'welcome':
          this.handlers.onWelcome(msg.clientId);
          break;
        case 'room_state':
          this.handlers.onRoomChange(msg.room);
          break;
        case 'error':
          this.handlers.onError(msg.message);
          break;
        case 'match_snapshot':
          this.handlers.onMatchSnapshot(msg.snapshot);
          break;
        case 'match_events':
          this.handlers.onMatchEvents(msg.events);
          break;
        case 'pong': {
          const rtt = Math.max(1, Date.now() - msg.clientTime);
          this.handlers.onLatency(rtt);
          break;
        }
      }
    };

    ws.onerror = () => {
      // onclose handles reconnect cleanly
    };

    ws.onclose = () => {
      if (this.pingTimer) {
        clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      this.ws = null;
      this.handlers.onStatusChange('disconnected');

      if (!this.closedManually) {
        if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => {
          this.connect();
        }, 2000);
      }
    };
  }

  public destroy(): void {
    this.closedManually = true;
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private send(msg: ClientToServerMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public createRoom(params: {
    mode: OnlineMode;
    nickname: string;
    color: FighterColorId;
    pvpRoundsToWin: 2 | 3;
    pvpThemeIndex: number;
    isPublic: boolean;
  }): void {
    this.send({
      type: 'create_room',
      ...params,
    });
  }

  public joinRoom(roomCode: string, nickname: string, color: FighterColorId): void {
    this.send({
      type: 'join_room',
      roomCode,
      nickname,
      color,
    });
  }

  public leaveRoom(): void {
    this.send({ type: 'leave_room' });
  }

  public updateLobby(patch: {
    color?: FighterColorId;
    mode?: OnlineMode;
    pvpRoundsToWin?: 2 | 3;
    pvpThemeIndex?: number;
    ready?: boolean;
    isPublic?: boolean;
  }): void {
    this.send({
      type: 'update_lobby',
      ...patch,
    });
  }

  public startMatch(): void {
    this.send({ type: 'start_match' });
  }

  public rematch(): void {
    this.send({ type: 'rematch' });
  }

  public returnLobby(): void {
    this.send({ type: 'return_lobby' });
  }

  public sendInput(payload: OnlinePlayerInputPayload): void {
    this.send({ type: 'input', payload });
  }

  public sendDraftPick(choiceIndex: number): void {
    this.send({ type: 'draft_pick', choiceIndex });
  }
}
