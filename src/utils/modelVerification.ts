import type { ModelDefinition, StoredModelRecord } from '../models/modelTypes';
import type { ModelVerificationStatus } from '../types/app';

export interface VerificationReport {
  status: ModelVerificationStatus;
  label: string;
  detail: string;
  canDownload: boolean;
  canExecute: boolean;
}

/**
 * Evaluates a model's honest verification status before installation or execution.
 */
export function evaluateModelVerification(
  model: ModelDefinition,
  stored?: Omit<StoredModelRecord, 'blob'> | null
): VerificationReport {
  if (model.configStatus === 'unconfigured') {
    return {
      status: 'unsupported',
      label: 'Model Source Not Configured',
      detail: 'No verified download URL or SHA-256 checksum is configured for this entry.',
      canDownload: false,
      canExecute: false,
    };
  }

  const licenseNormalized = (model.license || '').toLowerCase();
  const hasKnownLicense =
    licenseNormalized.length > 0 &&
    !licenseNormalized.includes('unknown') &&
    !licenseNormalized.includes('unspecified');

  if (stored) {
    if (stored.sha256Expected && !stored.checksumVerified) {
      return {
        status: 'checksum-failed',
        label: 'Checksum Failed',
        detail: 'Stored file SHA-256 does not match the expected registry checksum. Execution blocked until reinstalled.',
        canDownload: Boolean(model.downloadUrl),
        canExecute: false,
      };
    }

    if (!stored.supportedProviders || stored.supportedProviders.length === 0) {
      return {
        status: 'incompatible',
        label: 'Incompatible',
        detail: 'No supported browser execution provider is listed for this model.',
        canDownload: false,
        canExecute: false,
      };
    }

    if (!hasKnownLicense) {
      return {
        status: 'license-unknown',
        label: 'License Unknown',
        detail: 'Local model imported without a declared license. Check usage rights before distribution.',
        canDownload: false,
        canExecute: true,
      };
    }

    if (stored.isLocalImport && !stored.sha256Expected) {
      return {
        status: 'pending',
        label: 'Verification Pending',
        detail: 'Locally imported ONNX file has a computed SHA-256 fingerprint, but no external reference checksum was supplied.',
        canDownload: false,
        canExecute: true,
      };
    }

    return {
      status: 'verified',
      label: 'Verified',
      detail: stored.sha256Expected
        ? 'Downloaded locally and SHA-256 integrity verified.'
        : 'Verified registry model stored locally.',
      canDownload: Boolean(model.downloadUrl),
      canExecute: true,
    };
  }

  if (!hasKnownLicense) {
    return {
      status: 'license-unknown',
      label: 'License Unknown',
      detail: 'Upstream license metadata is missing.',
      canDownload: Boolean(model.downloadUrl),
      canExecute: false,
    };
  }

  if (model.configStatus === 'verified' && model.downloadUrl && model.sha256) {
    return {
      status: 'verified',
      label: 'Verified Source',
      detail: 'Published download source, license, tensor spec, and SHA-256 checksum are verified.',
      canDownload: true,
      canExecute: false,
    };
  }

  return {
    status: 'pending',
    label: 'Verification Pending',
    detail: 'Incomplete verification metadata.',
    canDownload: Boolean(model.downloadUrl),
    canExecute: false,
  };
}
