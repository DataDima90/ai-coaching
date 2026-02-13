import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request: NextRequest) {
  try {
    // Check if user is authenticated and is admin
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Nicht authentifiziert' }, { status: 401 });
    }

    // Check if user is admin
    const { data: berater } = await supabase
      .from('berater')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!berater || berater.role !== 'admin') {
      return NextResponse.json({ error: 'Keine Admin-Berechtigung' }, { status: 403 });
    }

    // Parse request body
    const body = await request.json();
    const { email, name, role = 'berater' } = body;

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return NextResponse.json({ error: 'Gueltige E-Mail erforderlich' }, { status: 400 });
    }
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return NextResponse.json({ error: 'Name erforderlich (mind. 2 Zeichen)' }, { status: 400 });
    }
    if (role !== 'admin' && role !== 'berater') {
      return NextResponse.json({ error: 'Rolle muss "admin" oder "berater" sein' }, { status: 400 });
    }

    // Use admin client to invite user
    const adminSupabase = createAdminClient();

    // Get the site URL for the redirect
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || request.headers.get('origin') || 'http://localhost:3000';

    // Generate invite link (doesn't send email automatically)
    const { data: linkData, error: linkError } = await adminSupabase.auth.admin.generateLink({
      type: 'invite',
      email: email.trim(),
      options: {
        data: {
          name: name.trim(),
          invited: true,
        },
        redirectTo: `${siteUrl}/auth/callback`,
      },
    });

    if (linkError) {
      if (linkError.message.includes('already registered')) {
        return NextResponse.json({ error: 'Benutzer mit dieser E-Mail existiert bereits' }, { status: 409 });
      }
      throw linkError;
    }

    if (!linkData.user) {
      throw new Error('Benutzer konnte nicht erstellt werden');
    }

    // Extract token from the action link and build our direct link
    const actionLink = linkData.properties?.action_link;
    let inviteLink = '';
    if (actionLink) {
      const url = new URL(actionLink);
      const token = url.searchParams.get('token');
      inviteLink = `${siteUrl}/auth/callback?token_hash=${token}&type=invite`;
    }

    const inviteData = { user: linkData.user };

    // Create berater entry
    const { error: beraterError } = await adminSupabase
      .from('berater')
      .insert({
        id: inviteData.user.id,
        email: email.trim().toLowerCase(),
        name: name.trim(),
        role,
      });

    if (beraterError) {
      // If berater insert fails, we should clean up the auth user
      // But for now, we'll just log and return error
      console.error('Failed to create berater entry:', beraterError);
      return NextResponse.json({ error: 'Berater-Eintrag konnte nicht erstellt werden' }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: `Einladung für ${name.trim()} erstellt`,
      inviteLink,
      berater: {
        id: inviteData.user.id,
        email: email.trim().toLowerCase(),
        name: name.trim(),
        role,
      },
    }, { status: 201 });
  } catch (error) {
    console.error('Invite error:', error);
    const message = error instanceof Error ? error.message : 'Einladung fehlgeschlagen';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
