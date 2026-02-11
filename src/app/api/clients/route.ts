import { NextRequest, NextResponse } from 'next/server';
import { createClient, listClients } from '@/lib/db/clients';

export async function GET() {
  try {
    const clients = await listClients();
    return NextResponse.json(clients);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to list clients';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, industry } = body;

    if (!name || typeof name !== 'string' || name.trim().length === 0 || name.trim().length > 100) {
      return NextResponse.json({ error: 'name is required (1-100 characters)' }, { status: 400 });
    }
    if (!industry || typeof industry !== 'string' || industry.trim().length === 0 || industry.trim().length > 100) {
      return NextResponse.json({ error: 'industry is required (1-100 characters)' }, { status: 400 });
    }

    const client = await createClient({ name: name.trim(), industry: industry.trim() });
    return NextResponse.json(client, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create client';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
