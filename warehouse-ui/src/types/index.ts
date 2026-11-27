export type Role = "ADMIN" | "AUDITOR" | "TECHNICIAN";
export interface User {
  id: number;
  username: string;
  role: Role;
  is_active: boolean;
}
export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  location: number;
  created_at: string;
  updated_at: string;
}
export interface Location {
  id: number;
  code: string;
  row: number;
  column: string;
  is_transfer_point: boolean;
  pallet: Pallet | null;
}
export interface Shuttle {
  identifier: string;
  status: string;
  battery_percentage: number;
  updated_at: string;
}
export interface Statistics {
  capacity: number;
  occupied_count: number;
  free_count: number;
  occupancy_percentage: number;
  pallets: Pallet[];
}
export interface HistoryPoint {
  date: string;
  occupied_count: number;
  free_count: number;
}
