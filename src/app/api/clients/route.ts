import { NextRequest, NextResponse } from 'next/server';
import { createClient as createDbClient, listClients } from '@/lib/db/clients';
import { createClient } from '@/lib/supabase/server';
import { PrimaryContactInput } from '@/types/client';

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
    // Get current user
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    const body = await request.json();
    const { name, industry, primaryContact } = body;

    // Validate required fields
    if (!name || typeof name !== 'string' || name.trim().length === 0 || name.trim().length > 100) {
      return NextResponse.json({ error: 'Name ist erforderlich (1-100 Zeichen)' }, { status: 400 });
    }
    if (!industry || typeof industry !== 'string' || industry.trim().length === 0 || industry.trim().length > 100) {
      return NextResponse.json({ error: 'Branche ist erforderlich (1-100 Zeichen)' }, { status: 400 });
    }

    // Validate primary contact if provided
    let validatedContact: PrimaryContactInput | undefined;
    if (primaryContact) {
      if (!primaryContact.name || typeof primaryContact.name !== 'string' || primaryContact.name.trim().length === 0) {
        return NextResponse.json({ error: 'Ansprechpartner Name ist erforderlich' }, { status: 400 });
      }
      if (!primaryContact.role || typeof primaryContact.role !== 'string' || primaryContact.role.trim().length === 0) {
        return NextResponse.json({ error: 'Ansprechpartner Rolle ist erforderlich' }, { status: 400 });
      }
      if (!primaryContact.email || typeof primaryContact.email !== 'string' || !primaryContact.email.includes('@')) {
        return NextResponse.json({ error: 'Gueltige E-Mail des Ansprechpartners erforderlich' }, { status: 400 });
      }

      validatedContact = {
        name: primaryContact.name.trim(),
        role: primaryContact.role.trim(),
        email: primaryContact.email.trim().toLowerCase(),
      };
    }

    // Create client with current user as assigned berater
    const client = await createDbClient(
      {
        name: name.trim(),
        industry: industry.trim(),
        primaryContact: validatedContact,
      },
      user?.id // Automatically assign to current user
    );

    return NextResponse.json(client, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Kundenprojekt konnte nicht erstellt werden';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
