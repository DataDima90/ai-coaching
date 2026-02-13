import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export interface BeraterInfo {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'berater';
}

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Nicht authentifiziert' }, { status: 401 });
    }

    // Get berater info
    const { data: berater, error } = await supabase
      .from('berater')
      .select('id, name, email, role')
      .eq('id', user.id)
      .single();

    if (error || !berater) {
      // User is authenticated but not in berater table
      // This shouldn't happen in normal flow, but handle gracefully
      return NextResponse.json({
        id: user.id,
        name: user.user_metadata?.name || user.email?.split('@')[0] || 'Unbekannt',
        email: user.email || '',
        role: 'berater',
      } as BeraterInfo);
    }

    return NextResponse.json(berater as BeraterInfo);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Fehler beim Laden der Benutzerdaten';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
