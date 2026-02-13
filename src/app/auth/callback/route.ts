import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const type = searchParams.get('type');
  const next = searchParams.get('next') ?? '/';

  const supabase = await createClient();

  // Handle PKCE code exchange (normal login flow)
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error('Code exchange error:', error);
      return NextResponse.redirect(`${origin}/login?error=auth_callback_error`);
    }
  }

  // Handle invite/recovery token (invite flow)
  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as 'invite' | 'recovery' | 'email',
    });
    if (error) {
      console.error('Token verification error:', error);
      return NextResponse.redirect(`${origin}/login?error=invalid_token`);
    }
  }

  // Check if user is now authenticated
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_error`);
  }

  // Check if this is an invited user who needs to set password
  const isInvited = user.user_metadata?.invited;
  if (isInvited) {
    return NextResponse.redirect(`${origin}/auth/set-password`);
  }

  // Success - redirect to destination
  const forwardedHost = request.headers.get('x-forwarded-host');
  const isLocalEnv = process.env.NODE_ENV === 'development';

  if (isLocalEnv) {
    return NextResponse.redirect(`${origin}${next}`);
  } else if (forwardedHost) {
    return NextResponse.redirect(`https://${forwardedHost}${next}`);
  } else {
    return NextResponse.redirect(`${origin}${next}`);
  }
}
