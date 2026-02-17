import { listContacts, addContact, deleteContact } from '@/lib/db/clients';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const contacts = await listContacts(id);
    return Response.json({ contacts });
  } catch (error) {
    console.error('Failed to load contacts:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to load contacts' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    if (!body.name || typeof body.name !== 'string' || body.name.trim() === '') {
      return Response.json({ error: 'name is required' }, { status: 400 });
    }

    const contact = await addContact(id, {
      name: body.name.trim(),
      role: body.role?.trim() || undefined,
      email: body.email?.trim() || undefined,
      phone: body.phone?.trim() || undefined,
      isPrimary: body.isPrimary ?? false,
      contactType: body.contactType || undefined,
    });

    return Response.json({ contact }, { status: 201 });
  } catch (error) {
    console.error('Failed to add contact:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to add contact' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await params; // validate route param exists
    const { searchParams } = new URL(request.url);
    const contactId = searchParams.get('contactId');

    if (!contactId) {
      return Response.json({ error: 'contactId query param is required' }, { status: 400 });
    }

    await deleteContact(contactId);
    return Response.json({ success: true });
  } catch (error) {
    console.error('Failed to delete contact:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to delete contact' },
      { status: 500 }
    );
  }
}
