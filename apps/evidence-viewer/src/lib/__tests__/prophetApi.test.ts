import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { sendPackToProphetApi } from '../prophetApi';

describe('prophetApi', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('POSTs to {baseUrl}/v1/prophet/from-auditor-pack with multipart field "pack" and optional x-api-key', async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ schema: 'pact.prophet_response.v1', prophet_summary: {} }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const zip = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
    await sendPackToProphetApi('http://localhost:4004', zip, 'test.zip', 'my-key');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe('http://localhost:4004/v1/prophet/from-auditor-pack');
    expect(opts?.method).toBe('POST');
    expect(opts?.headers).toEqual({ 'x-api-key': 'my-key' });
    expect(opts?.body).toBeInstanceOf(FormData);
    const form = opts?.body as FormData;
    expect(form.get('pack')).toBeInstanceOf(Blob);
  });

  it('strips trailing slash from baseUrl', async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ schema: 'pact.prophet_response.v1' }), { status: 200 })
    );
    await sendPackToProphetApi('http://localhost:4004/', new Uint8Array(0), 'x.zip');
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:4004/v1/prophet/from-auditor-pack');
  });

  it('throws with status and message on non-OK response', async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'Pack verification failed', message: 'Bad pack' }), {
        status: 422,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    await expect(
      sendPackToProphetApi('http://localhost:4004', new Uint8Array(0), 'x.zip')
    ).rejects.toMatchObject({ status: 422, message: 'Bad pack' });
  });
});
