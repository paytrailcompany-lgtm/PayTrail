import fs from 'node:fs';
import path from 'node:path';

// Parse .env.local if present
try {
  const envContent = fs.readFileSync(path.resolve(process.cwd(), '.env.local'), 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
} catch {
  // Ignore missing .env.local
}

const serverUrl = (process.env.CONDUCTOR_SERVER_URL || 'https://developer.orkescloud.com/api').replace(/\/$/, '');
const authKey = process.env.CONDUCTOR_AUTH_KEY;
const authSecret = process.env.CONDUCTOR_AUTH_SECRET;

async function main() {
  console.log('[PayTrail Conductor] Connecting to:', serverUrl);

  if (!authKey || !authSecret) {
    console.error('Error: CONDUCTOR_AUTH_KEY and CONDUCTOR_AUTH_SECRET must be set.');
    process.exit(1);
  }

  // 1. Authenticate with Orkes
  console.log('[PayTrail Conductor] Authenticating with Orkes Cloud...');
  const tokenRes = await fetch(`${serverUrl}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ keyId: authKey, keySecret: authSecret }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    console.error('Authentication failed:', tokenRes.status, errText);
    process.exit(1);
  }

  const { token } = await tokenRes.json();
  console.log('[PayTrail Conductor] Authentication SUCCESS! Obtained JWT token.');

  // 2. Register PayTrail Payment Reminder Workflow Definition
  const workflowDefinition = [
    {
      name: 'paytrail_milestone_reminder_flow',
      description: 'Orchestrates automated creator payment reminders across Email and WhatsApp',
      version: 1,
      tasks: [
        {
          name: 'evaluate_due_date',
          taskReferenceName: 'evaluate_milestone',
          type: 'SET_VARIABLE',
          inputParameters: {
            milestoneId: '${workflow.input.milestoneId}',
            amountINR: '${workflow.input.amountINR}',
            status: 'EVALUATED'
          }
        }
      ],
      inputParameters: ['dealId', 'milestoneId', 'recipientEmail', 'amountINR'],
      outputParameters: {
        settlementStatus: '${evaluate_milestone.output.status}'
      },
      schemaVersion: 2,
      restartable: true
    }
  ];

  console.log('[PayTrail Conductor] Registering workflow definition: paytrail_milestone_reminder_flow...');
  const regRes = await fetch(`${serverUrl}/metadata/workflow`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'X-Authorization': token,
    },
    body: JSON.stringify(workflowDefinition),
  });

  if (!regRes.ok) {
    const regErr = await regRes.text();
    console.warn('Note on workflow registration (status ' + regRes.status + '):', regErr);
  } else {
    console.log('[PayTrail Conductor] Workflow definition registered successfully!');
  }

  // 3. Test Starting a Workflow Execution
  console.log('[PayTrail Conductor] Testing workflow execution dispatch...');
  const startRes = await fetch(`${serverUrl}/workflow/paytrail_milestone_reminder_flow?version=1`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Authorization': token,
    },
    body: JSON.stringify({
      input: {
        dealId: 'deal_test_preview_1',
        milestoneId: 'ms_test_preview_1',
        recipientEmail: 'brand.accounts@example.com',
        amountINR: 45000,
      },
      correlationId: 'test_deal_corr_1',
    }),
  });

  if (startRes.ok) {
    const executionId = (await startRes.text()).replace(/"/g, '');
    console.log('[PayTrail Conductor] LIVE WORKFLOW STARTED SUCCESSFULLY! ID:', executionId);
  } else {
    const startErr = await startRes.text();
    console.warn('Start workflow response:', startRes.status, startErr);
  }
}

main().catch(console.error);
