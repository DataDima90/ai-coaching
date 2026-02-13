import { loadAgentSettings, updateAgentSetting } from '@/lib/db/agent-settings';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await loadAgentSettings();
    return Response.json({ settings });
  } catch (error) {
    console.error('Failed to load agent settings:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to load agent settings' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { toolName, requiresConfirmation } = body;

    if (!toolName || typeof toolName !== 'string') {
      return Response.json({ error: 'toolName ist erforderlich' }, { status: 400 });
    }
    if (typeof requiresConfirmation !== 'boolean') {
      return Response.json({ error: 'requiresConfirmation muss ein Boolean sein' }, { status: 400 });
    }

    await updateAgentSetting(toolName, requiresConfirmation);
    return Response.json({ success: true });
  } catch (error) {
    console.error('Failed to update agent setting:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to update agent setting' },
      { status: 500 }
    );
  }
}
