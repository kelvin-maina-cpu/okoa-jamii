import { describe, expect, it, vi } from 'vitest';
import type { LocationCaptureResult } from './locationService';
import { prepareSosSubmission } from './sosSubmission';

vi.mock('./locationService', () => ({ captureCurrentLocation: vi.fn() }));

const identity = { incidentType: 'other' as const, clientGeneratedId: 'unique-sos-client-id-001', occurredAt: '2026-11-26T10:00:00.000Z' };

describe('prepare SOS submission', () => {
  it('includes coordinates when GPS capture succeeds', async () => {
    const capture = vi.fn().mockResolvedValue({ ok: true, location: { latitude: -1.2, longitude: 36.8 }, message: 'GPS captured' } satisfies LocationCaptureResult);
    const result = await prepareSosSubmission(identity.incidentType, identity.clientGeneratedId, identity.occurredAt, capture);
    expect(capture).toHaveBeenCalledOnce();
    expect(result.payload.location).toEqual({ latitude: -1.2, longitude: 36.8 });
    expect(result.locationUnavailable).toBe(false);
    expect(result.payload.clientGeneratedId).toBe(identity.clientGeneratedId);
  });

  it('continues without coordinates when location permission is denied', async () => {
    const capture = vi.fn().mockResolvedValue({ ok: false, reason: 'permission-denied', message: 'Permission denied' } satisfies LocationCaptureResult);
    const result = await prepareSosSubmission(identity.incidentType, identity.clientGeneratedId, identity.occurredAt, capture);
    expect(result.payload).not.toHaveProperty('location');
    expect(result.locationUnavailable).toBe(true);
  });

  it('continues without coordinates after a GPS timeout', async () => {
    const capture = vi.fn().mockRejectedValue(new Error('Location request timed out'));
    const result = await prepareSosSubmission(identity.incidentType, identity.clientGeneratedId, identity.occurredAt, capture);
    expect(result.payload).not.toHaveProperty('location');
    expect(result.locationUnavailable).toBe(true);
  });

  it('does not fabricate coordinates when the location service reports unavailable GPS', async () => {
    const capture = vi.fn().mockResolvedValue({ ok: false, reason: 'unavailable', message: 'GPS unavailable' } satisfies LocationCaptureResult);
    const result = await prepareSosSubmission(identity.incidentType, identity.clientGeneratedId, identity.occurredAt, capture);
    expect(result.payload).toMatchObject({ ...identity, description: expect.any(String) });
    expect(result.payload).not.toHaveProperty('location');
  });
});
