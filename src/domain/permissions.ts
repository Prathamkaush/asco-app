import {
  Action,
  Employee,
  Module,
  Permissions,
  Role,
  actions,
  categories,
  folders,
  modules,
} from './models';
export const validAccount = (u?: Employee): u is Employee => !!u && u.active && !u.deletedAt;
export const isAdmin = (u?: Employee) => validAccount(u) && u.admin;
export const canAccessProject = (u: Employee | undefined, p: string) =>
  validAccount(u) && (u.admin || u.projects.includes(p));
export const canAccessModule = (u: Employee | undefined, p: string, m: Module) =>
  canAccessProject(u, p) && !!u && (u.admin || !!u.permissions[m]?.includes('view'));
export const canPerformAction = (u: Employee | undefined, p: string, m: Module, a: Action) =>
  canAccessModule(u, p, m) && !!u && (u.admin || !!u.permissions[m]?.includes(a));
export const canAccessDocumentFolder = (u: Employee | undefined, p: string, f: string) =>
  canAccessModule(u, p, 'documents') && !!u && (u.admin || u.folders.includes(f));
export const canAccessDrawingCategory = (u: Employee | undefined, p: string, c: string) =>
  canAccessModule(u, p, 'drawings') && !!u && (u.admin || u.categories.includes(c));
export function rolePreset(role: Role): {
  permissions: Permissions;
  folders: string[];
  categories: string[];
} {
  const permissions: Permissions = {
    expense: [],
    dpr: [],
    indent: [],
    documents: [],
    drawings: [],
  };
  if (role === 'Owner / Admin' || role === 'Project Manager') {
    for (const m of modules) permissions[m] = [...actions[m]];
  } else if (role === 'Accountant') {
    permissions.expense = ['view', 'add', 'edit', 'export'];
    permissions.dpr = ['view', 'share'];
    permissions.indent = ['view'];
    permissions.documents = ['view', 'upload', 'share'];
  } else {
    permissions.dpr = ['view', 'add', 'edit', 'share'];
    permissions.indent = ['view', 'add', 'edit', 'receive'];
    permissions.drawings = ['view', 'share'];
    if (role === 'Site Engineer') {
      permissions.expense = ['view', 'add'];
      permissions.documents = ['view', 'share'];
    }
    if (role === 'Storekeeper') {
      permissions.dpr = ['view'];
      permissions.documents = ['view', 'upload', 'share'];
    }
  }
  return { permissions, folders: [...folders], categories: [...categories] };
}
export const kolkataDay = (value: string | Date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));
export const sameDay = (value: string, now = new Date()) => kolkataDay(value) === kolkataDay(now);
