/**
 * @tame/sdk — TAME Core API TypeScript 타입.
 *
 * .eduapp 개발자는 다음 타입을 import해서 자동완성·타입체크 이득을 얻는다.
 * 런타임 구현은 Shell preload(contextBridge)에서 주입한다.
 *
 * 권위 출처: TAME 개발자 명세서 §4.
 */

export interface TameAPI {
  app: AppAPI;
  storage: StorageAPI;
  fs: FsAPI;
  dialog: DialogAPI;
  clipboard: ClipboardAPI;
  print: PrintAPI;
  /** Tier 2 only. Tier 1에서 호출 시 PERMISSION_DENIED. */
  network: NetworkAPI;
  /** Tier 2 only. Tier 1에서 호출 시 PERMISSION_DENIED. */
  shell: ShellAPI;
  notify: NotifyAPI;
  log: LogAPI;
  i18n: I18nAPI;
  events: EventsAPI;
  /** P9 — audience: "students"/"shared" 공유 상태. */
  shared: SharedAPI;
}

export interface AppAPI {
  readonly id: string;
  readonly version: string;
  readonly tier: 1 | 2;
  /** 격리 데이터 디렉토리 (.eduapp 자기 ID 폴더). */
  readonly dataDir: string;
  readonly locale: string;
  getConfig<T = unknown>(key: string): Promise<T | null>;
  setConfig(key: string, value: unknown): Promise<void>;
  reload(): Promise<void>;
  close(): Promise<void>;
  /** 자기 자신의 manifest 요약. ui.mode="auto" 자동 폼 생성 등에 사용. */
  manifest(): Promise<ManifestSummary>;
}

export interface ManifestInputDecl {
  id: string;
  label: string;
  type: string;
  required?: boolean;
  description?: string;
  default?: unknown;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  step?: number;
  accept?: string;
}

export interface ManifestOutputDecl {
  id: string;
  label: string;
  type: string;
  description?: string;
}

export interface ManifestSummary {
  id: string;
  name: string;
  version: string;
  shortDescription?: string;
  description?: string;
  tier: 1 | 2;
  category: string;
  inputs?: ManifestInputDecl[];
  outputs?: ManifestOutputDecl[];
  ui?: { mode?: "auto" | "custom" };
}

export interface StorageAPI {
  get<T = unknown>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
  list(prefix?: string): Promise<string[]>;
  clear(): Promise<void>;
}

export interface FileHandle {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly size: number;
  readonly mimeType?: string;
}

export interface FolderHandle {
  readonly id: string;
  readonly name: string;
  readonly path: string;
}

export interface PickOpts {
  title?: string;
  filters?: { name: string; extensions: string[] }[];
  defaultPath?: string;
}

export interface SaveOpts extends PickOpts {
  suggestedName?: string;
}

export interface FsAPI {
  pickOpenFile(opts?: PickOpts): Promise<FileHandle | null>;
  pickOpenFiles(opts?: PickOpts): Promise<FileHandle[]>;
  pickSaveFile(opts?: SaveOpts): Promise<FileHandle | null>;
  pickFolder(): Promise<FolderHandle | null>;
  readText(handle: FileHandle): Promise<string>;
  readBytes(handle: FileHandle): Promise<Uint8Array>;
  writeText(handle: FileHandle, text: string): Promise<void>;
  writeBytes(handle: FileHandle, bytes: Uint8Array): Promise<void>;
  /** Tier 2: 임시 디렉토리 핸들 발급 (앱 종료 시 자동 정리). */
  tempDir(): Promise<FolderHandle>;
}

export interface DialogAPI {
  alert(opts: { title?: string; message: string }): Promise<void>;
  confirm(opts:
    | string
    | { title?: string; message: string; okLabel?: string; cancelLabel?: string }
  ): Promise<boolean>;
  prompt(opts:
    | string
    | { title?: string; message?: string; placeholder?: string; defaultValue?: string; multiline?: boolean }
  ): Promise<string | null>;
}

export interface ClipboardAPI {
  readText(): Promise<string>;
  writeText(text: string): Promise<void>;
}

export interface PrintAPI {
  /** 현재 .eduapp 창의 인쇄 다이얼로그 호출. */
  print(opts?: { silent?: boolean }): Promise<boolean>;
}

export interface NetworkResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Record<string, string>;
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
  json<T = unknown>(): Promise<T>;
}

export interface NetworkAPI {
  /** manifest.allowedHosts에 등록된 도메인으로만 요청 가능. HTTPS 강제. */
  fetch(url: string, init?: RequestInit): Promise<NetworkResponse>;
}

export interface ExecOpts {
  cwd?: string;
  env?: Record<string, string>;
  timeoutMs?: number;
  stdin?: string | Uint8Array;
}

export interface ExecResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

export interface ShellAPI {
  /** manifest.binaries에 등록된 ID로만 실행 가능. */
  exec(binId: string, args: string[], opts?: ExecOpts): Promise<ExecResult>;
}

export interface NotifyAPI {
  show(opts: { title: string; body?: string; silent?: boolean }): Promise<void>;
}

export interface LogLevel {
  debug: "debug";
  info: "info";
  warn: "warn";
  error: "error";
}

export interface LogAPI {
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

export interface I18nAPI {
  readonly locale: string;
  t(key: string, vars?: Record<string, string | number>): string;
}

export type LifecycleEvent = "beforeClose" | "localeChange" | "configChange" | "activate";

export interface EventsAPI {
  on(event: LifecycleEvent, cb: () => void): () => void;
}

/**
 * tame.shared — audience: "students" / "shared" .eduapp이 사용.
 *  - 교사 측: IPC로 SharedManager 접근
 *  - 학생 측: WebSocket으로 동기화
 *
 * audience: "teacher"인 .eduapp에서 호출 시 의미 없음 (값은 로컬에만 존재).
 */
export interface SharedAnswerEntry {
  studentId: string;
  payload: unknown;
  at: string;
}

export interface SharedAPI {
  /** 키-값 공유 상태 쓰기. 모든 구독자에게 즉시 푸시. */
  set(key: string, value: unknown): Promise<void>;
  /** 현재 값 한 번 조회. */
  get<T = unknown>(key: string): Promise<T | null>;
  /** 키 목록 (옵션 prefix 필터). */
  list(prefix?: string): Promise<string[]>;
  /**
   * 키 변경 구독. 구독 즉시 현재 값(있다면) 한 번 푸시 후 변경 시마다 콜백.
   * 반환된 unsubscribe 함수를 호출해 구독 해제.
   */
  subscribe<T = unknown>(key: string, cb: (value: T) => void): () => void;
  /** 학생 측이 응답을 제출. 교사 측이 listAnswers로 수집. */
  submitAnswer(payload: unknown): Promise<void>;
  /** 교사 측에서 누적 응답 조회. */
  listAnswers(): Promise<SharedAnswerEntry[]>;
  /** 응답 푸시 구독 (교사 측). */
  onAnswer(cb: (entry: SharedAnswerEntry) => void): () => void;
  /** 누적 응답 초기화 (교사 측). */
  clearAnswers(): Promise<void>;
}


/**
 * 표준화된 에러 코드. Promise 거부 시 TameError로 통일.
 * .eduapp는 err.code로 분기 처리한다.
 */
export type TameErrorCode =
  | "PERMISSION_DENIED"
  | "PERMISSION_UNKNOWN"
  | "USER_CANCELLED"
  | "NOT_FOUND"
  | "INVALID_INPUT"
  | "QUOTA_EXCEEDED"
  | "TIMEOUT"
  | "BINARY_NOT_FOUND"
  | "NETWORK_ERROR"
  | "INTERNAL";

export interface TameError extends Error {
  code: TameErrorCode;
  details?: Record<string, unknown>;
}

declare global {
  interface Window {
    tame: TameAPI;
  }
}

export {};
