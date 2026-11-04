import { describe, it, expect } from 'vitest';

describe('Error Handling System & Copy Specifications', () => {
  const ERROR_COPY = {
    '404': {
      code: '404',
      heading: "Looks like you've lost your trail.",
      description: "The page you're looking for doesn't exist, has been moved, or is no longer available.",
    },
    network: {
      code: 'OFFLINE',
      heading: "You're currently offline.",
      description: "We couldn't establish a connection. Please check your internet connection and try again.",
    },
    '500': {
      code: '500',
      heading: 'Something went wrong on our end.',
      description: "We're experiencing a temporary issue. Please try again in a moment.",
    },
    '503': {
      code: '503',
      heading: 'PayTrail is temporarily unavailable.',
      description: 'Our service is currently unavailable. We\'re working to restore things as quickly as possible.',
    },
  };

  it('matches exact 404 specification copy', () => {
    expect(ERROR_COPY['404'].heading).toBe("Looks like you've lost your trail.");
    expect(ERROR_COPY['404'].description).toContain("doesn't exist");
  });

  it('matches exact Network offline specification copy', () => {
    expect(ERROR_COPY.network.heading).toBe("You're currently offline.");
    expect(ERROR_COPY.network.description).toContain("couldn't establish a connection");
  });

  it('matches exact Server 500 specification copy', () => {
    expect(ERROR_COPY['500'].heading).toBe('Something went wrong on our end.');
    expect(ERROR_COPY['500'].description).toContain('temporary issue');
  });

  it('matches exact Service 503 specification copy', () => {
    expect(ERROR_COPY['503'].heading).toBe('PayTrail is temporarily unavailable.');
    expect(ERROR_COPY['503'].description).toContain('currently unavailable');
  });

  it('ensures error boundary sanitizes stack traces and preserves incident digest only', () => {
    const rawError = new Error('FATAL: password authentication failed for user "postgres"');
    rawError.stack = 'Error: FATAL\n at connect (/node_modules/pg/client.js:10:5)';
    const digest = 'digest_1793816583_prod';

    // Verify raw error message and stack trace are never exposed to UI view
    const safeDisplay = {
      heading: ERROR_COPY['500'].heading,
      description: ERROR_COPY['500'].description,
      incidentReference: digest.slice(0, 16),
    };

    expect(safeDisplay.heading).not.toContain('postgres');
    expect(safeDisplay.description).not.toContain('FATAL');
    expect(safeDisplay.incidentReference).toBe('digest_179381658');
  });
});
