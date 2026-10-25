import { NextResponse } from 'next/server';
import { apiBase } from '../../../../lib/api-config';

export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get('token');
  if (!token || token.length > 2048)
    return NextResponse.json({ error: 'Invalid unsubscribe link.' }, { status: 400 });
  try {
    const upstream = await fetch(
      `${apiBase}/newsletter/unsubscribe?token=${encodeURIComponent(token)}`,
      {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: '{}',
        cache: 'no-store',
        signal: AbortSignal.timeout(12_000),
      },
    );
    const body = await upstream.json().catch(() => ({}));
    return NextResponse.json(body, {
      status: upstream.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json(
      { error: 'Unsubscribe could not be completed. Please try again.' },
      { status: 503 },
    );
  }
}
