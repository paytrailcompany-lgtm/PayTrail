import 'server-only';
import { logger } from '@/lib/logger';
import type {
  ConductorClientConfig,
  ConductorResponse,
  ConductorWorkflowExecution,
  StartWorkflowOptions,
} from './types';

/**
 * PayTrail Conductor OSS Client
 *
 * Provides a lightweight, high-reliability REST client for orchestrating
 * background jobs and multi-step workflows with Conductor OSS or Orkes Cloud.
 *
 * Uses native fetch (Node 18+) without pulling incompatible peer dependencies,
 * making it 100% compatible with Next.js Turbopack and Vercel Serverless.
 */
export class ConductorClient {
  private readonly serverUrl: string;
  private readonly authKey?: string;
  private readonly authSecret?: string;
  private readonly token?: string;
  private readonly timeoutMs: number;
  private cachedToken?: string;
  private tokenExpiresAt: number = 0;

  constructor(config?: ConductorClientConfig) {
    const rawUrl = (
      config?.serverUrl ||
      process.env.CONDUCTOR_SERVER_URL ||
      ''
    ).replace(/\/$/, '');
    // Normalize: strip trailing '/api' so endpoints can consistently prepend '/api/...'
    this.serverUrl = rawUrl.endsWith('/api') ? rawUrl.slice(0, -4) : rawUrl;
    this.authKey = config?.authKey || process.env.CONDUCTOR_AUTH_KEY;
    this.authSecret = config?.authSecret || process.env.CONDUCTOR_AUTH_SECRET;
    this.token = config?.token || process.env.CONDUCTOR_AUTH_TOKEN;
    this.timeoutMs = config?.timeoutMs || 10000;
  }

  /**
   * Returns true if a valid Conductor server URL is configured.
   */
  public isConfigured(): boolean {
    return Boolean(this.serverUrl && this.serverUrl.startsWith('http'));
  }

  /**
   * Automatically resolves an Orkes Cloud JWT token when authKey & authSecret are provided.
   */
  private async getAuthToken(): Promise<string | undefined> {
    if (this.token) return this.token;
    if (!this.authKey || !this.authSecret) return undefined;

    if (this.cachedToken && Date.now() < this.tokenExpiresAt - 60000) {
      return this.cachedToken;
    }

    try {
      const res = await fetch(`${this.serverUrl}/api/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyId: this.authKey, keySecret: this.authSecret }),
      });

      if (res.ok) {
        const data = (await res.json()) as { token?: string };
        if (data.token) {
          this.cachedToken = data.token;
          this.tokenExpiresAt = Date.now() + 3600 * 1000;
          return data.token;
        }
      }
    } catch {
      // Fall back to direct key/secret headers if /api/token is unsupported
    }

    return undefined;
  }

  /**
   * Builds authentication and standard headers for Conductor API requests.
   */
  private async getHeaders(): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    const token = await this.getAuthToken();
    if (token) {
      headers['X-Authorization'] = token;
      headers['Authorization'] = `Bearer ${token}`;
    } else if (this.authKey && this.authSecret) {
      headers['X-Auth-Key'] = this.authKey;
      headers['X-Auth-Secret'] = this.authSecret;
    }

    return headers;
  }

  /**
   * Dispatches an HTTP request to the Conductor server with timeout protection.
   */
  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ConductorResponse<T>> {
    if (!this.isConfigured()) {
      logger.warn('[Conductor Client] Skipped request: CONDUCTOR_SERVER_URL is unconfigured');
      return {
        success: false,
        error: 'Conductor server URL is unconfigured',
      };
    }

    const url = `${this.serverUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const authHeaders = await this.getHeaders();
      const response = await fetch(url, {
        ...options,
        headers: {
          ...authHeaders,
          ...(options.headers as Record<string, string>),
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const contentType = response.headers.get('content-type') || '';
      let data: T | undefined;

      if (contentType.includes('application/json')) {
        data = (await response.json()) as T;
      } else {
        const text = await response.text();
        data = (text as unknown) as T;
      }

      if (!response.ok) {
        const errorMessage =
          typeof data === 'object' && data !== null && 'message' in (data as Record<string, unknown>)
            ? String((data as Record<string, unknown>).message)
            : `HTTP ${response.status} ${response.statusText}`;

        logger.error('[Conductor Client] API call failed', {
          endpoint,
          status: response.status,
          error: errorMessage,
        });

        return {
          success: false,
          error: errorMessage,
          statusCode: response.status,
        };
      }

      return {
        success: true,
        data,
        statusCode: response.status,
      };
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const errorMessage = isAbort
        ? `Request timed out after ${this.timeoutMs}ms`
        : err instanceof Error
        ? err.message
        : String(err);

      logger.error('[Conductor Client] Network or execution failure', {
        endpoint,
        error: errorMessage,
      });

      return {
        success: false,
        error: errorMessage,
      };
    }
  }

  /**
   * Starts a new workflow execution in Conductor.
   * Target endpoint: POST /api/workflow/{name}
   */
  public async startWorkflow(
    options: StartWorkflowOptions
  ): Promise<ConductorResponse<{ workflowId: string }>> {
    const { name, version, input, correlationId, priority, taskToDomain } = options;

    const queryParams = new URLSearchParams();
    if (version !== undefined) queryParams.set('version', String(version));

    const endpoint = `/api/workflow/${encodeURIComponent(name)}${
      queryParams.toString() ? `?${queryParams.toString()}` : ''
    }`;

    const payload: Record<string, unknown> = {
      ...(input ? { input } : {}),
      ...(correlationId ? { correlationId } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(taskToDomain ? { taskToDomain } : {}),
    };

    const result = await this.request<string>(endpoint, {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!result.success || !result.data) {
      return {
        success: false,
        error: result.error || 'Failed to start workflow',
        statusCode: result.statusCode,
      };
    }

    return {
      success: true,
      data: {
        workflowId: typeof result.data === 'string' ? result.data.replace(/"/g, '') : String(result.data),
      },
      statusCode: result.statusCode,
    };
  }

  /**
   * Retrieves the current execution details and task statuses of a workflow.
   * Target endpoint: GET /api/workflow/{workflowId}?includeTasks=true
   */
  public async getWorkflowStatus(
    workflowId: string
  ): Promise<ConductorResponse<ConductorWorkflowExecution>> {
    if (!workflowId) {
      return { success: false, error: 'workflowId is required' };
    }

    return this.request<ConductorWorkflowExecution>(
      `/api/workflow/${encodeURIComponent(workflowId)}?includeTasks=true`,
      { method: 'GET' }
    );
  }

  /**
   * Pauses an actively running workflow.
   * Target endpoint: PUT /api/workflow/{workflowId}/pause
   */
  public async pauseWorkflow(workflowId: string): Promise<ConductorResponse<void>> {
    if (!workflowId) {
      return { success: false, error: 'workflowId is required' };
    }

    return this.request<void>(
      `/api/workflow/${encodeURIComponent(workflowId)}/pause`,
      { method: 'PUT' }
    );
  }

  /**
   * Resumes a paused workflow.
   * Target endpoint: PUT /api/workflow/{workflowId}/resume
   */
  public async resumeWorkflow(workflowId: string): Promise<ConductorResponse<void>> {
    if (!workflowId) {
      return { success: false, error: 'workflowId is required' };
    }

    return this.request<void>(
      `/api/workflow/${encodeURIComponent(workflowId)}/resume`,
      { method: 'PUT' }
    );
  }

  /**
   * Terminates a running or stalled workflow with an optional reason.
   * Target endpoint: DELETE /api/workflow/{workflowId}
   */
  public async terminateWorkflow(
    workflowId: string,
    reason?: string
  ): Promise<ConductorResponse<void>> {
    if (!workflowId) {
      return { success: false, error: 'workflowId is required' };
    }

    const query = reason ? `?reason=${encodeURIComponent(reason)}` : '';
    return this.request<void>(
      `/api/workflow/${encodeURIComponent(workflowId)}${query}`,
      { method: 'DELETE' }
    );
  }
}

/**
 * Singleton instance configured from standard environment variables.
 */
export const conductor = new ConductorClient();
