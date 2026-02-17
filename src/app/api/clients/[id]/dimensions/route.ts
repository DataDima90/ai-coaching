import { loadDimensionAnswers, upsertDimensionAnswer } from '@/lib/db/dimensions';
import { DimensionKey, ConfidenceLevel, DIMENSION_DEFINITIONS } from '@/types/dimensions';

export const dynamic = 'force-dynamic';

const VALID_DIMENSIONS = DIMENSION_DEFINITIONS.map((d) => d.key);
const VALID_CONFIDENCE: ConfidenceLevel[] = ['high', 'medium', 'low'];

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const answers = await loadDimensionAnswers(id);
    return Response.json({ answers });
  } catch (error) {
    console.error('Failed to load dimension answers:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to load dimensions' },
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
    const { dimension, questionKey, answer, confidence } = body;

    if (!dimension || !VALID_DIMENSIONS.includes(dimension as DimensionKey)) {
      return Response.json({ error: 'Invalid dimension' }, { status: 400 });
    }
    if (!questionKey || typeof questionKey !== 'string') {
      return Response.json({ error: 'questionKey is required' }, { status: 400 });
    }
    if (confidence != null && !VALID_CONFIDENCE.includes(confidence)) {
      return Response.json({ error: 'Invalid confidence level' }, { status: 400 });
    }

    const result = await upsertDimensionAnswer(
      id,
      dimension as DimensionKey,
      questionKey,
      answer ?? null,
      confidence ?? null,
      body.sourceId ?? null,
      body.updatedBy ?? 'berater'
    );

    return Response.json({ success: true, answer: result });
  } catch (error) {
    console.error('Failed to save dimension answer:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to save dimension' },
      { status: 500 }
    );
  }
}
