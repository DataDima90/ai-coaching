import { supabase } from '@/lib/db/supabase';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { data, error } = await supabase
      .from('clients')
      .select('berater_note')
      .eq('id', id)
      .single();

    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json({ note: data.berater_note });
  } catch (error) {
    console.error('Failed to load berater note:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to load note' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { note } = body;

    if (typeof note !== 'string') {
      return Response.json({ error: 'note must be a string' }, { status: 400 });
    }

    const { error } = await supabase
      .from('clients')
      .update({ berater_note: note, updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) return Response.json({ error: error.message }, { status: 500 });
    return Response.json({ success: true });
  } catch (error) {
    console.error('Failed to save berater note:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to save note' },
      { status: 500 }
    );
  }
}
