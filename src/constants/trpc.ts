/**
 * Most calls one request may carry. The client splits larger batches and the
 * server refuses them, so one request cannot stand in for hundreds.
 */
export const MAX_BATCH_SIZE = 10;
