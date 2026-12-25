import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { MAX_BATCH_SIZE } from '@/constants/trpc';
import { appRouter, createTRPCContext } from '../../../../server';

const handler = (req: Request) =>
  fetchRequestHandler({
    endpoint: '/api/trpc',
    req,
    router: appRouter,
    maxBatchSize: MAX_BATCH_SIZE,
    createContext: ({ req }: { req: Request }) => createTRPCContext({ req }),
    // The visitor gets a general message, so this is the only place the cause shows.
    onError: ({ path, error }) => {
      if (error.code === 'INTERNAL_SERVER_ERROR') {
        console.error(`tRPC failed on ${path ?? '<no path>'}:`, error.cause ?? error);
      }
    },
  });

export { handler as GET, handler as POST };
