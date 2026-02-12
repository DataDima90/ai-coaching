import { NextRequest } from 'next/server';
import { loadMessages } from '@/lib/db/messages';

export async function GET(request: NextRequest) {
  const clientId = request.nextUrl.searchParams.get('clientId');
  if (!clientId) {
    return Response.json({ error: 'clientId query parameter is required' }, { status: 400 });
  }

  try {
    const messages = await loadMessages(clientId);
    return Response.json({ messages });
  } catch (error) {
    console.error('Failed to load messages:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to load messages' },
      { status: 500 }
    );
  }
}
