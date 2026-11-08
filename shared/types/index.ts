import { roles } from "../constants/index";

export type Role = (typeof roles)[number];

export interface Field {
  key: string;
  label: string;
  type?:
    | "text"
    | "textarea"
    | "number"
    | "date"
    | "datetime-local"
    | "email"
    | "select"
    | "file"
    | "password"
    | "checkbox";
  options?: string[];
  required?: boolean;
  min?: number;
  max?: number;
  section?: string;
  ref?: string;
}

export interface Module {
  key: string;
  label: string;
  singular: string;
  prefix: string;
  description: string;
  fields: Field[];
  columns: string[];
  states?: string[];
  approval?: Role;
  creator?: Role;
}

export type Data = Record<string, any>;

export interface RecordItem {
  id: string;
  code: string;
  module: string;
  data: Data;
  status: string;
  createdBy: number | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  duplicate?: boolean;
}

export interface User {
  id: number;
  name: string;
  username: string;
  email: string;
  role: Role;
  department: string;
}

export type Action = "view" | "create" | "edit" | "delete" | "approve";
