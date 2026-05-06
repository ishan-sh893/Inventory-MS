import mongoose from 'mongoose';

/**
 * Runs work inside a transaction when the deployment supports it (replica set).
 * Falls back to session=null (no transaction) on standalone MongoDB, matching order checkout behavior.
 */
export async function runWithTransactionSafe(
  work: (session: mongoose.ClientSession | null) => Promise<void>,
): Promise<void> {
  let session: mongoose.ClientSession | null = null;
  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      await work(session);
    });
  } catch (err) {
    const msg = (err as Error).message || '';
    if (msg.includes('Transaction numbers are only allowed')) {
      if (session) {
        session.endSession();
        session = null;
      }
      await work(null);
      return;
    }
    if (session) {
      session.endSession();
      session = null;
    }
    throw err;
  } finally {
    if (session) {
      session.endSession();
      session = null;
    }
  }
}
