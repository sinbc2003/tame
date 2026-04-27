import type { WebSocket as WSClient } from "ws";
import { EventEmitter } from "node:events";

/**
 * P9 단계 3 — 공유 상태 관리.
 *
 * audience="shared" .eduapp이 한 인스턴스 상태를 다수와 공유.
 * audience="students" .eduapp이 학생 응답을 교사에게 제출.
 *
 * 한 SharedState는 한 .eduapp 세션에 대응 (appId 키).
 * 메모리 상주, 세션 종료 시 정리.
 */

export interface AnswerEntry {
  studentId: string;
  payload: unknown;
  at: string;
}

export type SharedListener = (key: string, value: unknown) => void;
export type AnswerListener = (entry: AnswerEntry) => void;

export class SharedState extends EventEmitter {
  private state = new Map<string, unknown>();
  private subscribers = new Map<string, Set<WSClient>>();
  private answers: AnswerEntry[] = [];

  set(key: string, value: unknown): void {
    this.state.set(key, value);
    this.broadcast(key, value);
    this.emit("set", key, value);
  }

  get(key: string): unknown {
    return this.state.has(key) ? this.state.get(key) : null;
  }

  list(prefix?: string): string[] {
    const keys = [...this.state.keys()];
    return prefix ? keys.filter((k) => k.startsWith(prefix)) : keys;
  }

  subscribe(ws: WSClient, key: string): void {
    let subs = this.subscribers.get(key);
    if (!subs) {
      subs = new Set();
      this.subscribers.set(key, subs);
    }
    subs.add(ws);
    if (this.state.has(key)) {
      try {
        ws.send(JSON.stringify({ type: "update", key, value: this.state.get(key) }));
      } catch { /* ignore */ }
    }
  }

  unsubscribeAll(ws: WSClient): void {
    for (const subs of this.subscribers.values()) subs.delete(ws);
  }

  submitAnswer(studentId: string, payload: unknown): AnswerEntry {
    const entry: AnswerEntry = {
      studentId,
      payload,
      at: new Date().toISOString(),
    };
    this.answers.push(entry);
    this.emit("answer", entry);
    return entry;
  }

  listAnswers(): AnswerEntry[] {
    return this.answers.slice();
  }

  clearAnswers(): void {
    this.answers.length = 0;
    this.emit("clearAnswers");
  }

  clear(): void {
    this.state.clear();
    this.answers.length = 0;
    this.subscribers.clear();
    this.removeAllListeners();
  }

  private broadcast(key: string, value: unknown): void {
    const subs = this.subscribers.get(key);
    if (!subs) return;
    const payload = JSON.stringify({ type: "update", key, value });
    for (const ws of subs) {
      if ((ws as { readyState?: number }).readyState === 1) {
        try { ws.send(payload); } catch { /* ignore */ }
      }
    }
  }
}

/** appId별 SharedState 인스턴스 풀. */
export class SharedManager {
  private states = new Map<string, SharedState>();

  for(appId: string): SharedState {
    let s = this.states.get(appId);
    if (!s) {
      s = new SharedState();
      this.states.set(appId, s);
    }
    return s;
  }

  has(appId: string): boolean {
    return this.states.has(appId);
  }

  drop(appId: string): void {
    const s = this.states.get(appId);
    if (s) {
      s.clear();
      this.states.delete(appId);
    }
  }
}
