import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseGeminiErrorInfo,
  runWithModelRetry,
  TUTOR_MODEL_CHAIN,
} from './geminiService';

test('parseGeminiErrorInfo extracts structured 503 UNAVAILABLE errors without raw JSON', () => {
  const err = new Error(
    JSON.stringify({
      error: {
        code: 503,
        message: 'This model is currently experiencing high demand.',
        status: 'UNAVAILABLE',
      },
    })
  );
  const parsed = parseGeminiErrorInfo(err);
  assert.equal(parsed.httpStatus, 503);
  assert.equal(parsed.isRetryable, true);
  assert.ok(!parsed.userMessage.includes('{'));
  assert.match(parsed.userMessage, /padat|Coba Lagi/i);
});

test('parseGeminiErrorInfo flags 403 PERMISSION_DENIED as non-retryable Secrets error', () => {
  const err = new Error(
    JSON.stringify({
      error: {
        code: 403,
        message: 'Request had insufficient authentication scopes.',
        status: 'PERMISSION_DENIED',
      },
    })
  );
  const parsed = parseGeminiErrorInfo(err);
  assert.equal(parsed.httpStatus, 403);
  assert.equal(parsed.isRetryable, false);
  assert.match(parsed.userMessage, /Settings > Secrets/i);
});

test('runWithModelRetry falls back to secondary active model when primary returns 503', async () => {
  const calls: string[] = [];
  const noSleep = async () => {};
  const { result, modelUsed } = await runWithModelRetry(
    async (model) => {
      calls.push(model);
      if (model === TUTOR_MODEL_CHAIN[0]) {
        throw new Error(
          JSON.stringify({
            error: { code: 503, message: 'High demand', status: 'UNAVAILABLE' },
          })
        );
      }
      return 'Penjelasan pH asam basa lengkap.';
    },
    {
      attemptsPerModel: 2,
      baseDelayMs: 1,
      sleepFn: noSleep,
    }
  );

  assert.equal(result, 'Penjelasan pH asam basa lengkap.');
  assert.equal(modelUsed, TUTOR_MODEL_CHAIN[1]);
  assert.deepEqual(calls, [
    TUTOR_MODEL_CHAIN[0],
    TUTOR_MODEL_CHAIN[0],
    TUTOR_MODEL_CHAIN[1],
  ]);
});

test('runWithModelRetry stops immediately on non-retryable 403 auth error', async () => {
  const calls: string[] = [];
  await assert.rejects(
    () =>
      runWithModelRetry(
        async (model) => {
          calls.push(model);
          throw new Error(
            JSON.stringify({
              error: { code: 403, message: 'Invalid key', status: 'PERMISSION_DENIED' },
            })
          );
        },
        { attemptsPerModel: 2, baseDelayMs: 0, sleepFn: async () => {} }
      ),
    /PERMISSION_DENIED/
  );
  assert.equal(calls.length, 1);
});
