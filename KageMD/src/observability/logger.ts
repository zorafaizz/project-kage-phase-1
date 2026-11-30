import { pino, type DestinationStream, type Logger } from 'pino';
import { redactJidForLog, redactSensitiveData } from 'zobaileys';

export interface RedactedLogger {
  info(msg: string, meta?: Record<string, unknown>): void;
  warn(msg: string, meta?: Record<string, unknown>): void;
  error(msg: string, meta?: Record<string, unknown>): void;
  debug(msg: string, meta?: Record<string, unknown>): void;
  redactJid(jid: string): string;
}

export function createRedactedPinoLogger(
  name: string,
  level: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent' = 'info',
  destination?: DestinationStream
): RedactedLogger {
  const logger: Logger = pino({ name, level }, destination);

  const sanitize = (meta?: Record<string, unknown>): Record<string, unknown> => {
    if (!meta) return {};
    const cloned = redactSensitiveData(meta);
    return (typeof cloned === 'object' && cloned !== null ? cloned : { value: cloned }) as Record<string, unknown>;
  };

  return {
    info(msg: string, meta?: Record<string, unknown>) {
      logger.info(sanitize(meta), msg);
    },
    warn(msg: string, meta?: Record<string, unknown>) {
      logger.warn(sanitize(meta), msg);
    },
    error(msg: string, meta?: Record<string, unknown>) {
      logger.error(sanitize(meta), msg);
    },
    debug(msg: string, meta?: Record<string, unknown>) {
      logger.debug(sanitize(meta), msg);
    },
    redactJid(jid: string): string {
      return redactJidForLog(jid);
    }
  };
}
