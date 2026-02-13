import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

// Toggle active status (activate/deactivate)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { is_active } = body;

    if (typeof is_active !== 'boolean') {
      return NextResponse.json({ error: 'is_active muss ein Boolean sein' }, { status: 400 });
    }

    // Check if user is authenticated and is admin
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Nicht authentifiziert' }, { status: 401 });
    }

    // Check if user is admin
    const { data: currentBerater } = await supabase
      .from('berater')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!currentBerater || currentBerater.role !== 'admin') {
      return NextResponse.json({ error: 'Keine Admin-Berechtigung' }, { status: 403 });
    }

    // Prevent self-deactivation
    if (id === user.id && !is_active) {
      return NextResponse.json({ error: 'Du kannst dich nicht selbst deaktivieren' }, { status: 400 });
    }

    // Use admin client to update
    const adminSupabase = createAdminClient();

    const { data: updatedBerater, error } = await adminSupabase
      .from('berater')
      .update({ is_active })
      .eq('id', id)
      .select('id, name, email, role, is_active')
      .single();

    if (error) {
      throw error;
    }

    return NextResponse.json({
      success: true,
      message: is_active ? 'Zugang aktiviert' : 'Zugang deaktiviert',
      berater: updatedBerater,
    });
  } catch (error) {
    console.error('Toggle active error:', error);
    const message = error instanceof Error ? error.message : 'Aktion fehlgeschlagen';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Check if user is authenticated and is admin
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Nicht authentifiziert' }, { status: 401 });
    }

    // Check if user is admin
    const { data: currentBerater } = await supabase
      .from('berater')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!currentBerater || currentBerater.role !== 'admin') {
      return NextResponse.json({ error: 'Keine Admin-Berechtigung' }, { status: 403 });
    }

    // Prevent self-deletion
    if (id === user.id) {
      return NextResponse.json({ error: 'Du kannst dich nicht selbst löschen' }, { status: 400 });
    }

    // Check if berater exists
    const { data: targetBerater } = await supabase
      .from('berater')
      .select('id, name, email')
      .eq('id', id)
      .single();

    if (!targetBerater) {
      return NextResponse.json({ error: 'Berater nicht gefunden' }, { status: 404 });
    }

    // Use admin client to delete
    const adminSupabase = createAdminClient();

    // First, unassign any clients assigned to this berater
    await adminSupabase
      .from('clients')
      .update({ assigned_berater_id: null })
      .eq('assigned_berater_id', id);

    // Delete berater entry (this will cascade due to FK)
    const { error: beraterError } = await adminSupabase
      .from('berater')
      .delete()
      .eq('id', id);

    if (beraterError) {
      throw beraterError;
    }

    // Delete auth user
    const { error: authError } = await adminSupabase.auth.admin.deleteUser(id);

    if (authError) {
      console.error('Failed to delete auth user:', authError);
      // Don't fail the request - berater entry is already deleted
    }

    return NextResponse.json({
      success: true,
      message: `${targetBerater.name} wurde gelöscht`,
    });
  } catch (error) {
    console.error('Delete berater error:', error);
    const message = error instanceof Error ? error.message : 'Löschen fehlgeschlagen';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
