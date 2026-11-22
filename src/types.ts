export type AngleMode = 'DEG' | 'RAD';

export type WorkspaceTab = 'source' | 'cli' | 'history';

export interface HistoryEntry {
  id: string;
  expression: string;
  result: string;
  angleMode: AngleMode;
  durationMs: number;
  timestamp: string;
  isCustomBinary: boolean;
}

export interface CompileResult {
  ok: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  command: string;
  durationMs: number;
  isCustom: boolean;
  error?: string;
}

export interface EvalResponse {
  ok: boolean;
  result?: string;
  numericValue?: number | null;
  error?: string;
  durationMs: number;
  isCustom: boolean;
}
