'use client';

import { useEffect, useState } from 'react';

type DBCounts = { users: number; leads: number; subscribers: number };
type DBCheck = DBCounts | { error: string };

type OpenAIWarning = { warning: string };
type OpenAICheck = 'ok' | OpenAIWarning | 'skipped';

type HealthResponse = {
  ok: boolean;
  marker?: string;
  version?: string;
  timestamp?: string;
  checks: {
    db?: DBCheck;
    openai?: OpenAICheck;
  };
};

// ---- Type guards (no `any`) ----
function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null;
}
function hasKey<K extends string>(
  x: unknown,
  key: K
): x is Record<K, unknown> {
  return isObject(x) && key in x;
}
function isDbError(x: DBCheck | undefined): x is { error: string } {
  return hasKey(x, 'error') && typeof x.error === 'string';
}
function isOpenAIWarning(x: OpenAICheck | undefined): x is OpenAIWarning {
  return isObject(x) && hasKey(x, 'warning') && typeof x.warning === 'string';
}

export default function StatusPage() {
  const [status, setStatus] = useState<'green' | 'yellow' | 'red'>('red');
  const [message, setMessage] = useState('Loading…');
  const [details, setDetails] = useState<string>('');

  useEffect(() => {
    fetch('/api/health', { cache: 'no-store' })
      .then((res) => res.json() as Promise<HealthResponse>)
      .then((data) => {
        const db = data.checks?.db;
        const openai = data.checks?.openai;

        // RED if overall not ok OR DB has error
        if (!data.ok || isDbError(db)) {
          setStatus('red');
          setMessage('❌ Database or critical service error');
          setDetails(isDbError(db) ? db.error : '');
          return;
        }

        // YELLOW if OpenAI has warning
        if (isOpenAIWarning(openai)) {
          setStatus('yellow');
          setMessage('⚠️ Degraded: OpenAI warning (quota/timeout)');
          setDetails(openai.warning);
          return;
        }

        // GREEN otherwise
        setStatus('green');
        setMessage('✅ All systems operational');
        setDetails('');
      })
      .catch(() => {
        setStatus('red');
        setMessage('❌ Could not reach /api/health');
        setDetails('');
      });
  }, []);

  const color =
    status === 'green' ? '#16a34a' : status === 'yellow' ? '#f59e0b' : '#dc2626';

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        gap: '1rem',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0a0a0a',
        color: 'white',
        fontFamily:
          'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif',
        padding: '2rem',
        textAlign: 'center',
      }}
    >
      <h1 style={{ fontSize: '2rem', marginBottom: '0.25rem' }}>
        Infinity AI — System Status
      </h1>
      <div
        style={{
          width: 120,
          height: 120,
          borderRadius: '9999px',
          background: color,
          display: 'grid',
          placeItems: 'center',
          fontWeight: 800,
          letterSpacing: 1,
        }}
      >
        {status.toUpperCase()}
      </div>
      <p style={{ fontSize: '1.125rem', maxWidth: 800 }}>{message}</p>
      {details ? (
        <pre
          style={{
            background: '#111827',
            border: '1px solid #1f2937',
            borderRadius: 12,
            padding: '1rem',
            maxWidth: 900,
            overflowX: 'auto',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            opacity: 0.9,
            fontSize: 14,
          }}
        >
          {details}
        </pre>
      ) : null}
      <p style={{ opacity: 0.7, fontSize: 12, marginTop: '0.5rem' }}>
        Reading <code>/api/health</code> in real time.
      </p>
    </main>
  );
}
