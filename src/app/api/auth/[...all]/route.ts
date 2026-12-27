import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/lib/auth';

/**
 * The auth endpoints this site uses. The library serves many more, and an update
 * can add others; those edit accounts by rules of their own, so anything not
 * listed here does not exist. Profile changes go through the tRPC `user` router.
 */
const ENDPOINTS = {
  GET: ['get-session', 'callback/github', 'error'],
  POST: ['sign-in/social', 'sign-out'],
};

const handlers = toNextJsHandler(auth);

const serve = (method: keyof typeof ENDPOINTS) => (request: Request) => {
  const path = new URL(request.url).pathname.replace(/^\/api\/auth\//, '');
  return ENDPOINTS[method].includes(path)
    ? handlers[method](request)
    : new Response('Not Found', { status: 404 });
};

export const GET = serve('GET');
export const POST = serve('POST');
