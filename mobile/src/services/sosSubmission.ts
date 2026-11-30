import { IncidentType, CreateIncidentInput } from '../types/incidents';
import { captureCurrentLocation, LocationCaptureResult } from './locationService';

export interface PreparedSosSubmission {
  payload: CreateIncidentInput;
  locationUnavailable: boolean;
}

/** GPS is useful context for an SOS, but a permission/GPS failure must not block creating the report. */
export async function prepareSosSubmission(
  incidentType: IncidentType,
  clientGeneratedId: string,
  occurredAt: string,
  captureLocation: () => Promise<LocationCaptureResult> = captureCurrentLocation,
): Promise<PreparedSosSubmission> {
  let captured: LocationCaptureResult | undefined;
  try {
    captured = await captureLocation();
  } catch {
    // Treat native location module failures and timeouts as unavailable location.
  }

  const location = captured?.ok && captured.location
    ? { latitude: captured.location.latitude, longitude: captured.location.longitude }
    : undefined;

  return {
    payload: {
      incidentType,
      description: 'Emergency SOS activated. Immediate assistance requested.',
      ...(location ? { location } : {}),
      occurredAt,
      clientGeneratedId,
    },
    locationUnavailable: !location,
  };
}
