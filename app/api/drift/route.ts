import { NextResponse } from 'next/server';
import { z } from 'zod';
import { compareScopeDrift } from '@/lib/drift';
import { AppError, toAppError } from '@/lib/errors';

export const maxDuration = 30;

const DriftRequestSchema = z.object({
  approvedCorpus: z.string().min(1),
  newMessage: z.string(),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    const err = new AppError('EMPTY_INPUT', 'Invalid request body.');
    return NextResponse.json({ error: err.toJSON() }, { status: err.statusCode });
  }

  const parsed = DriftRequestSchema.safeParse(body);
  if (!parsed.success) {
    const err = new AppError(
      'EMPTY_INPUT',
      'Both approved brief context and a new client message are required.'
    );
    return NextResponse.json({ error: err.toJSON() }, { status: err.statusCode });
  }

  try {
    const result = await compareScopeDrift({
      approvedCorpus: parsed.data.approvedCorpus,
      newMessage: parsed.data.newMessage,
    });
    return NextResponse.json({ result }, { status: 200 });
  } catch (err) {
    const appError = toAppError(err);
    return NextResponse.json(
      { error: appError.toJSON() },
      { status: appError.statusCode }
    );
  }
}
