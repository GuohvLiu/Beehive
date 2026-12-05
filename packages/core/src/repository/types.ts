export type UserRole = "admin" | "viewer";
export type UserStatus = "active" | "disabled";
export type ProjectStatus = "active" | "archived";
export type LicenseStatus = "active" | "revoked";

export interface UserRow {
  id: string;
  username: string;
  password_hash: string;
  role: UserRole;
  status: UserStatus;
  created_at: number;
  last_login_at: number | null;
}

export interface SessionRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: number;
  revoked_at: number | null;
  ip: string | null;
  user_agent: string | null;
  created_at: number;
}

export interface ProjectRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  features_json: string;
  status: ProjectStatus;
  created_at: number;
  updated_at: number;
}

export interface LicenseRow {
  id: string;
  project_id: string;
  machine_id: string;
  customer_json: string;
  features_json: string;
  max_users: number | null;
  max_devices: number | null;
  issued_at: number;
  expires_at: number | null;
  key_id: string;
  signature: string;
  content: string;
  status: LicenseStatus;
  revoked_at: number | null;
  revoked_reason: string | null;
  created_at: number;
}

export interface LicenseListRow extends LicenseRow {
  project_slug: string;
  project_name: string;
}
