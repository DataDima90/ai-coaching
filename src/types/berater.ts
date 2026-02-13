export type BeraterRole = 'admin' | 'berater';

export interface Berater {
  id: string;
  name: string;
  email: string;
  role: BeraterRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BeraterInfo {
  id: string;
  name: string;
  email: string;
  role: BeraterRole;
  is_active: boolean;
}
