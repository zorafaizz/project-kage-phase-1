import fs from 'node:fs';
import path from 'node:path';
import type { KageLabDb } from '../storage/db.js';

export interface ReconciledFeatureRecord {
  featureId: string;
  name: string;
  category: string;
  implementationStatus: string;
  exposure: string;
  offlineStatus: string;
  liveStatus: string;
  clientRenderingStatus: string;
}

export function seedFeaturesFromPhase0Registry(
  db: KageLabDb,
  featuresJsonPath: string = path.resolve(import.meta.dirname, '../../../ZoBaileys/research/features.json')
): ReconciledFeatureRecord[] {
  const raw = JSON.parse(fs.readFileSync(featuresJsonPath, 'utf8')) as {
    features: Array<{
      id: string;
      canonical_name: string;
      category: string;
      implementation_status: string;
      exposure: string;
      offline_verification_status: string;
      live_status?: string;
    }>;
  };

  const now = new Date().toISOString();
  const stmt = db.db.prepare(
    `INSERT INTO features (feature_id, name, category, implementation_status, exposure, offline_status, live_status, client_rendering_status, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(feature_id) DO UPDATE SET
       name = excluded.name,
       implementation_status = excluded.implementation_status,
       exposure = excluded.exposure,
       offline_status = excluded.offline_status,
       live_status = CASE WHEN features.live_status = 'NOT_TESTED' THEN excluded.live_status ELSE features.live_status END,
       updated_at = excluded.updated_at`
  );

  const records: ReconciledFeatureRecord[] = [];
  db.db.exec('BEGIN IMMEDIATE;');
  try {
    for (const item of raw.features) {
      // Phase 1 reconciliation rules (HYP-005 / ADR-105):
      // Separate exclusion check verification from implemented capability passes,
      // and ensure DEFERRED features do not inflate opt-in exports.
      const normalizedExposure =
        item.implementation_status === 'DEFERRED' ? 'NOT_EXPORTED' : item.exposure;
      const normalizedOffline =
        item.implementation_status === 'REJECTED' ? 'EXCLUDED_VERIFIED' : item.offline_verification_status;
      const liveStatus = item.live_status ?? 'NOT_TESTED';
      const clientRendering = 'NOT_VERIFIED_ON_CLIENT';

      stmt.run(
        item.id,
        item.canonical_name,
        item.category,
        item.implementation_status,
        normalizedExposure,
        normalizedOffline,
        liveStatus,
        clientRendering,
        now
      );

      records.push({
        featureId: item.id,
        name: item.canonical_name,
        category: item.category,
        implementationStatus: item.implementation_status,
        exposure: normalizedExposure,
        offlineStatus: normalizedOffline,
        liveStatus,
        clientRenderingStatus: clientRendering
      });
    }
    db.db.exec('COMMIT;');
  } catch (err) {
    db.db.exec('ROLLBACK;');
    throw err;
  }

  return records;
}
