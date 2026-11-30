import { ZoBaileysError } from 'zobaileys';

export type KageErrorCode =
  | 'ERR_CONFIG_INVALID'
  | 'ERR_SESSION_LOCKED'
  | 'ERR_LIVE_GATE_BLOCKED'
  | 'ERR_LIFECYCLE_INVALID'
  | 'ERR_PERMISSION_DENIED'
  | 'ERR_VALIDATION_REJECTED'
  | 'ERR_COMMAND_TIMEOUT'
  | 'ERR_PLUGIN_MANIFEST'
  | 'ERR_PLUGIN_FAULT'
  | 'ERR_QUEUE_OVERFLOW'
  | 'ERR_STORAGE_TX';

export class KageError extends Error {
  public readonly code: KageErrorCode;
  public readonly retryable: boolean;
  public readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    code: KageErrorCode,
    options: { retryable?: boolean; cause?: unknown; details?: Record<string, unknown> } = {}
  ) {
    super(message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = 'KageError';
    this.code = code;
    this.retryable = options.retryable ?? false;
    this.details = options.details;
  }

  public static fromUnknown(err: unknown, fallbackCode: KageErrorCode = 'ERR_VALIDATION_REJECTED'): KageError {
    if (err instanceof KageError) return err;
    if (err instanceof ZoBaileysError) {
      return new KageError(err.message, fallbackCode, {
        retryable: err.retryable,
        cause: err,
        details: { zobaileysReason: err.reasonCode, featureId: err.featureId }
      });
    }
    if (err instanceof Error) {
      return new KageError(err.message, fallbackCode, { cause: err });
    }
    return new KageError(String(err), fallbackCode);
  }
}
