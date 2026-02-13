import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { Berater } from '@/types/berater';

export async function GET() {
  try {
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

    // Get all beraters
    const { data: beraters, error } = await supabase
      .from('berater')
      .select('id, name, email, role, is_active, created_at, updated_at')
      .order('is_active', { ascending: false }) // Active users first
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    return NextResponse.json({ beraters: beraters as Berater[] });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Fehler beim Laden der Berater';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
