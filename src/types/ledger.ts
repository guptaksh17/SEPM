export type EventType = 'HARVEST' | 'TRANSIT' | 'QA_TEST' | 'FORMULATION' | 'CERTIFICATION' | 'PICKUP' | 'DROPOFF' | 'RECEIVE';
export type UserRole = 'farmer' | 'logistics' | 'inspector' | 'manufacturer' | 'certifier' | 'regulator';
export type BatchStatus = 'active' | 'in_transit' | 'qa_pending' | 'approved' | 'rejected' | 'formulated';
export type EntityType = 'farm' | 'lab' | 'transport' | 'factory' | 'certifier' | 'regulator';

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  organization: string;
  location: string;
  entity_id: string | null;
  created_at: string;
}

export interface Entity {
  id: string;
  owner_id: string;
  entity_type: EntityType;
  name: string;
  license_number: string;
  location: string;
  total_acres: number | null;
  organic_certified: boolean;
  gmp_license: string;
  accreditation: string;
  details: Record<string, any>;
  created_at: string;
}

export interface Crop {
  id: string;
  entity_id: string;
  species: string;
  planted_date: string;
  expected_yield: string;
  status: string;
  notes: string;
  created_at: string;
}

export interface HerbBatch {
  id: string;
  batch_id: string;
  herb_name: string;
  quantity: string;
  harvest_date: string;
  gps_lat: number | null;
  gps_lng: number | null;
  farmer_id: string;
  status: BatchStatus;
  formulated_into: string | null;
  entity_id: string | null;
  crop_id: string | null;
  photo_urls: string[];
  current_holder_entity_id: string | null;
  created_at: string;
  // Derived/optional metadata for UI (pulled from the first HARVEST ledger event)
  ipfs_hash?: string;
  ipfs_link?: string;
  blockchain_tx_hash?: string;
}

export interface LedgerEvent {
  id: string;
  batch_id: string;
  timestamp: string;
  user_id: string;
  event_type: EventType;
  payload: Record<string, any>;
  prev_hash: string;
  immutable_hash: string;
  created_at: string;
}

export interface Certificate {
  id: string;
  issuer_id: string;
  target_type: 'farmer' | 'batch' | 'entity';
  target_id: string;
  cert_type: string;
  issue_date: string;
  expiry_date: string;
  status: 'valid' | 'revoked';
  ipfs_hash: string;
  created_at: string;
}

export interface FinishedProduct {
  id: string;
  product_batch_id: string;
  product_name: string;
  manufacturer_id: string;
  source_batch_ids: string[];
  created_at: string;
}

export interface BatchCustody {
  id: string;
  batch_id: string;
  entity_id: string;
  custody_type: 'pickup' | 'dropoff';
  location: string;
  user_id: string;
  created_at: string;
}

export interface FacilityInventory {
  id: string;
  entity_id: string;
  batch_id: string;
  received_at: string;
  status: 'pending' | 'accepted' | 'rejected';
  user_id: string;
  created_at: string;
}

export const ROLE_TO_ENTITY: Record<UserRole, EntityType> = {
  farmer: 'farm',
  inspector: 'lab',
  logistics: 'transport',
  manufacturer: 'factory',
  certifier: 'certifier',
  regulator: 'regulator',
};
