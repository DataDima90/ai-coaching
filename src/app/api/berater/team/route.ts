import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Nicht authentifiziert' }, { status: 401 });
    }

    // Any authenticated berater can see the team
    const { data: beraters, error } = await supabase
      .from('berater')
      .select('id, name, email, role, is_active, created_at')
      .order('is_active', { ascending: false })
      .order('name', { ascending: true });

    if (error) {
      throw error;
    }

    // Count assigned clients per berater
    const { data: clientCounts, error: countError } = await supabase
      .from('clients')
      .select('assigned_berater_id');

    const countsMap = new Map<string, number>();
    if (!countError && clientCounts) {
      for (const row of clientCounts) {
        if (row.assigned_berater_id) {
          countsMap.set(row.assigned_berater_id, (countsMap.get(row.assigned_berater_id) ?? 0) + 1);
        }
      }
    }

    const team = (beraters ?? []).map((b) => ({
      ...b,
      clientCount: countsMap.get(b.id) ?? 0,
    }));

    return NextResponse.json({ team, currentUserId: user.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Fehler beim Laden des Teams';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
