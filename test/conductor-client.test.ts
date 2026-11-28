import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ConductorClient } from '@/lib/conductor/client';

describe('ConductorClient (Conductor OSS / Orkes REST Client)', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  describe('Configuration & Initialization', () => {
    it('reports not configured when serverUrl is missing or invalid', () => {
      const client = new ConductorClient({ serverUrl: '' });
      expect(client.isConfigured()).toBe(false);

      const clientWithBadUrl = new ConductorClient({ serverUrl: 'not-a-url' });
      expect(clientWithBadUrl.isConfigured()).toBe(false);
    });

    it('reports configured when serverUrl starts with http/https', () => {
      const client = new ConductorClient({ serverUrl: 'http://localhost:8080/api' });
      expect(client.isConfigured()).toBe(true);

      const secureClient = new ConductorClient({ serverUrl: 'https://conductor.example.com/api' });
      expect(secureClient.isConfigured()).toBe(true);
    });

    it('gracefully returns an error without network calls if unconfigured', async () => {
      const client = new ConductorClient({ serverUrl: '' });
      const res = await client.startWorkflow({ name: 'payment_reminder_v1' });

      expect(res.success).toBe(false);
      expect(res.error).toContain('unconfigured');
    });
  });

  describe('startWorkflow', () => {
    it('dispatches POST /api/workflow/{name} with input and returns workflowId', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'text/plain' }),
        text: async () => 'wf-12345-abcde',
      });
      global.fetch = mockFetch;

      const client = new ConductorClient({
        serverUrl: 'https://conductor.test.com/api',
        authKey: 'test-key',
        authSecret: 'test-secret',
      });

      const res = await client.startWorkflow({
        name: 'invoice_settlement_workflow',
        version: 2,
        input: { invoiceId: 'inv_100', creatorId: 'user_200' },
        correlationId: 'deal_300',
      });

      expect(res.success).toBe(true);
      expect(res.data?.workflowId).toBe('wf-12345-abcde');

      expect(mockFetch).toHaveBeenCalledWith(
        'https://conductor.test.com/api/workflow/invoice_settlement_workflow?version=2',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'X-Auth-Key': 'test-key',
            'X-Auth-Secret': 'test-secret',
          }),
          body: JSON.stringify({
            input: { invoiceId: 'inv_100', creatorId: 'user_200' },
            correlationId: 'deal_300',
          }),
        })
      );
    });

    it('handles JSON error response from Conductor server', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ message: 'Workflow definition invoice_flow not found' }),
      });
      global.fetch = mockFetch;

      const client = new ConductorClient({ serverUrl: 'http://localhost:8080/api' });
      const res = await client.startWorkflow({ name: 'invoice_flow' });

      expect(res.success).toBe(false);
      expect(res.statusCode).toBe(404);
      expect(res.error).toBe('Workflow definition invoice_flow not found');
    });
  });

  describe('getWorkflowStatus', () => {
    it('fetches workflow status and task details', async () => {
      const mockPayload = {
        workflowId: 'wf-abc',
        workflowName: 'reminder_flow',
        status: 'RUNNING',
        input: { dealId: 'deal_1' },
        tasks: [
          {
            taskId: 'task_1',
            taskType: 'HTTP',
            status: 'COMPLETED',
            referenceTaskName: 'send_whatsapp_task',
          },
        ],
      };

      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => mockPayload,
      });
      global.fetch = mockFetch;

      const client = new ConductorClient({
        serverUrl: 'http://localhost:8080/api',
        token: 'jwt-auth-token',
      });

      const res = await client.getWorkflowStatus('wf-abc');

      expect(res.success).toBe(true);
      expect(res.data?.status).toBe('RUNNING');
      expect(res.data?.tasks?.length).toBe(1);
      expect(res.data?.tasks?.[0].referenceTaskName).toBe('send_whatsapp_task');

      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8080/api/workflow/wf-abc?includeTasks=true',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            Authorization: 'Bearer jwt-auth-token',
            'X-Authorization': 'jwt-auth-token',
          }),
        })
      );
    });

    it('rejects empty workflowId without making network requests', async () => {
      const mockFetch = vi.fn();
      global.fetch = mockFetch;

      const client = new ConductorClient({ serverUrl: 'http://localhost:8080/api' });
      const res = await client.getWorkflowStatus('');

      expect(res.success).toBe(false);
      expect(res.error).toBe('workflowId is required');
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe('Workflow Lifecycle Controls (Pause, Resume, Terminate)', () => {
    it('dispatches pause with PUT method', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'text/plain' }),
        text: async () => '',
      });
      global.fetch = mockFetch;

      const client = new ConductorClient({ serverUrl: 'http://localhost:8080/api' });
      const res = await client.pauseWorkflow('wf-active');

      expect(res.success).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8080/api/workflow/wf-active/pause',
        expect.objectContaining({ method: 'PUT' })
      );
    });

    it('dispatches resume with PUT method', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'text/plain' }),
        text: async () => '',
      });
      global.fetch = mockFetch;

      const client = new ConductorClient({ serverUrl: 'http://localhost:8080/api' });
      const res = await client.resumeWorkflow('wf-paused');

      expect(res.success).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8080/api/workflow/wf-paused/resume',
        expect.objectContaining({ method: 'PUT' })
      );
    });

    it('dispatches terminate with DELETE method and optional reason', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'text/plain' }),
        text: async () => '',
      });
      global.fetch = mockFetch;

      const client = new ConductorClient({ serverUrl: 'http://localhost:8080/api' });
      const res = await client.terminateWorkflow('wf-stalled', 'Deal cancelled by creator');

      expect(res.success).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        'http://localhost:8080/api/workflow/wf-stalled?reason=Deal%20cancelled%20by%20creator',
        expect.objectContaining({ method: 'DELETE' })
      );
    });
  });

  describe('Network and Timeout Resilience', () => {
    it('catches network fetch errors gracefully', async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error('Connection refused to 8080'));

      const client = new ConductorClient({ serverUrl: 'http://localhost:8080/api' });
      const res = await client.startWorkflow({ name: 'test_wf' });

      expect(res.success).toBe(false);
      expect(res.error).toBe('Connection refused to 8080');
    });

    it('exchanges keyId and keySecret for an Orkes JWT token if /api/token succeeds', async () => {
      const mockFetch = vi.fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ token: 'orkes-jwt-token-123' }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'text/plain' }),
          text: async () => 'wf-999',
        });

      global.fetch = mockFetch;

      const client = new ConductorClient({
        serverUrl: 'https://developer.orkescloud.com/api',
        authKey: 'orkes-key',
        authSecret: 'orkes-secret',
      });

      const res = await client.startWorkflow({ name: 'orkes_test_flow' });

      expect(res.success).toBe(true);
      expect(res.data?.workflowId).toBe('wf-999');

      // First call was to /api/token
      expect(mockFetch).toHaveBeenNthCalledWith(
        1,
        'https://developer.orkescloud.com/api/token',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ keyId: 'orkes-key', keySecret: 'orkes-secret' }),
        })
      );

      // Second call passed the JWT token
      expect(mockFetch).toHaveBeenNthCalledWith(
        2,
        'https://developer.orkescloud.com/api/workflow/orkes_test_flow',
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-Authorization': 'orkes-jwt-token-123',
          }),
        })
      );
    });
  });
});
