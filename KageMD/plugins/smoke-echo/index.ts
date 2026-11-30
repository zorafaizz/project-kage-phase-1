import type { KagePlugin } from '../../src/plugins/manager.js';

export const smokeEchoPlugin: KagePlugin = {
  manifest: {
    id: 'smoke-echo',
    version: '0.1.0',
    entrypoint: './plugins/smoke-echo/index.js',
    requiredCapabilities: ['MSG-TEXT-BASIC'],
    subscribedEvents: ['message.received'],
    commands: ['ping']
  },
  onLoad(ctx) {
    ctx.registerCommand({
      name: 'ping',
      description: 'Smoke health ping reply',
      requiredRole: 'user',
      async execute(cmdCtx) {
        const res = await cmdCtx.replyText(`pong:${cmdCtx.correlationId}`);
        return res.status;
      }
    });
    ctx.subscribeEvent('message.received', (ev) => {
      ctx.logInfo('Observed sanitized message event', {
        eventId: ev.eventId,
        correlationId: ev.correlationId
      });
    });
  }
};
