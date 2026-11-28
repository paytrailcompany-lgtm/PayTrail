/**
 * Conductor OSS / Orkes Conductor TypeScript Definitions
 * Standard REST API types for workflow orchestration in PayTrail
 */

export type ConductorWorkflowStatus =
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'TIMED_OUT'
  | 'TERMINATED'
  | 'PAUSED';

export interface StartWorkflowOptions {
  name: string;
  version?: number;
  input?: Record<string, unknown>;
  correlationId?: string;
  priority?: number;
  taskToDomain?: Record<string, string>;
}

export interface ConductorTaskSummary {
  taskId: string;
  taskType: string;
  status: string;
  referenceTaskName: string;
  retryCount?: number;
  outputData?: Record<string, unknown>;
}

export interface ConductorWorkflowExecution {
  workflowId: string;
  workflowName: string;
  status: ConductorWorkflowStatus;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  tasks?: ConductorTaskSummary[];
  createTime?: number;
  startTime?: number;
  endTime?: number;
}

export interface ConductorClientConfig {
  serverUrl?: string;
  authKey?: string;
  authSecret?: string;
  token?: string;
  timeoutMs?: number;
}

export interface ConductorResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  statusCode?: number;
}
