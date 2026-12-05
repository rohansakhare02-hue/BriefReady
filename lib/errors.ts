export type ErrorCode =
  | 'EMPTY_INPUT'
  | 'TOO_LONG'
  | 'AUTH'
  | 'RATE_LIMIT'
  | 'OVERLOADED'
  | 'TIMEOUT'
  | 'BAD_AI_OUTPUT'
  | 'UNKNOWN';

export interface ErrorDetails {
  code: ErrorCode;
  message: string;
  statusCode: number;
  canRetry: boolean;
  offerSample: boolean;
}

export const ERROR_MESSAGES: Record<
  ErrorCode,
  Omit<ErrorDetails, 'code'>
> = {
  EMPTY_INPUT: {
    message: 'Please paste a client request before running analysis.',
    statusCode: 400,
    canRetry: false,
    offerSample: false,
  },
  TOO_LONG: {
    message:
      'Request exceeds the 8,000-character limit. Please shorten it and try again.',
    statusCode: 400,
    canRetry: false,
    offerSample: false,
  },
  AUTH: {
    message:
      'AI service is not configured or the API key was rejected. You can load the sample result instead.',
    statusCode: 503,
    canRetry: false,
    offerSample: true,
  },
  RATE_LIMIT: {
    message:
      'AI provider rate limit or quota was reached. Please wait a moment and retry, or load the sample result.',
    statusCode: 429,
    canRetry: true,
    offerSample: true,
  },
  OVERLOADED: {
    message: 'The AI service is busy. Please retry in a moment.',
    statusCode: 503,
    canRetry: true,
    offerSample: true,
  },
  TIMEOUT: {
    message:
      'The analysis timed out after 25 seconds. Please retry your request.',
    statusCode: 504,
    canRetry: true,
    offerSample: true,
  },
  BAD_AI_OUTPUT: {
    message:
      'The AI returned an invalid structure after retrying. Please try again.',
    statusCode: 502,
    canRetry: true,
    offerSample: true,
  },
  UNKNOWN: {
    message:
      'Something went wrong while analyzing your request. Please try again.',
    statusCode: 500,
    canRetry: true,
    offerSample: true,
  },
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly statusCode: number;
  readonly canRetry: boolean;
  readonly offerSample: boolean;

  constructor(code: ErrorCode, overrideMessage?: string) {
    const meta = ERROR_MESSAGES[code];
    super(overrideMessage ?? meta.message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = meta.statusCode;
    this.canRetry = meta.canRetry;
    this.offerSample = meta.offerSample;
  }

  toJSON(): ErrorDetails {
    return {
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
      canRetry: this.canRetry,
      offerSample: this.offerSample,
    };
  }
}

export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }
  if (err instanceof Error) {
    if (err.name === 'AbortError' || err.name === 'TimeoutError') {
      return new AppError('TIMEOUT');
    }
  }
  return new AppError('UNKNOWN');
}
