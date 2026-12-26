import { Action, Employee, Module, Project, Role } from './models';

export type AccountStatus = 'active' | 'suspended' | 'deleted';
export interface ManagedUser extends Employee {
  status: AccountStatus;
  createdAt: string;
  updatedAt: string;
}
export type AccountInput = Pick<
  Employee,
  'name' | 'mobile' | 'role' | 'projects' | 'permissions' | 'folders' | 'categories'
> & { status: 'active' | 'suspended' };
export interface AccountMetadata {
  moduleDefinitions?: import('./catalog').ModuleDefinition[];
  roles: Role[];
  customRoles: Role[];
  actions: Record<Module, Action[]>;
  folders: string[];
  categories: string[];
  projects: Project[];
  presets: Record<Role, Pick<Employee, 'permissions' | 'folders' | 'categories'>>;
}
export type RolePresetInput = Pick<Employee, 'permissions' | 'folders' | 'categories'>;
export interface AccountAudit {
  id: number;
  actor_name: string;
  action: string;
  entity_id: string;
  timestamp: string;
}
// Send only fields accepted by the account API, never cached admin/ID/audit fields.
export function accountInput(user: ManagedUser): AccountInput {
  return {
    name: user.name,
    mobile: user.mobile,
    role: user.role,
    projects: [...user.projects],
    permissions: Object.fromEntries(
      Object.entries(user.permissions).map(([module, actions]) => [module, [...actions]]),
    ) as Employee['permissions'],
    folders: [...user.folders],
    categories: [...user.categories],
    status: user.active ? 'active' : 'suspended',
  };
}
