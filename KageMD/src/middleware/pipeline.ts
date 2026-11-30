import { KageError } from '../core/errors.js';

export type MiddlewareNext = () => Promise<void>;
export type MiddlewareFn<TContext> = (ctx: TContext, next: MiddlewareNext) => Promise<void>;

export class MiddlewarePipeline<TContext extends { signal: AbortSignal }> {
  private readonly stack: Array<MiddlewareFn<TContext>> = [];

  public use(fn: MiddlewareFn<TContext>): this {
    this.stack.push(fn);
    return this;
  }

  public async execute(ctx: TContext, terminal: () => Promise<void>, timeoutMs: number): Promise<void> {
    let idx = -1;
    const dispatch = async (i: number): Promise<void> => {
      if (ctx.signal.aborted) {
        throw new KageError('Operation aborted before middleware completion', 'ERR_COMMAND_TIMEOUT');
      }
      if (i <= idx) {
        throw new KageError('Middleware next() called multiple times', 'ERR_VALIDATION_REJECTED');
      }
      idx = i;
      const fn = this.stack[i];
      if (!fn) {
        await terminal();
        return;
      }
      await fn(ctx, () => dispatch(i + 1));
    };

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new KageError(`Middleware pipeline exceeded ${timeoutMs}ms deadline`, 'ERR_COMMAND_TIMEOUT'));
      }, timeoutMs);
    });

    try {
      await Promise.race([dispatch(0), timeoutPromise]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
