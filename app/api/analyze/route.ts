import { NextResponse } from 'next/server';
import { analyzeRequest } from '@/lib/analysis';
import { AppError, toAppError } from '@/lib/errors';
import { AnalyzeRequestSchema } from '@/lib/schema';

export const maxDuration = 30;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    const err = new AppError('EMPTY_INPUT', 'Invalid request body.');
    return NextResponse.json({ error: err.toJSON() }, { status: err.statusCode });
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const err = new AppError('EMPTY_INPUT');
    return NextResponse.json({ error: err.toJSON() }, { status: err.statusCode });
  }

  try {
    const result = await analyzeRequest(parsed.data.text);
    return NextResponse.json({ result }, { status: 200 });
  } catch (err) {
    const appError = toAppError(err);
    return NextResponse.json(
      { error: appError.toJSON() },
      { status: appError.statusCode }
    );
  }
}
