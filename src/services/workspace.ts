import { Command } from '../domain/engine';
import { Attachment, Database, EntryInput, Module } from '../domain/models';
import { useStore } from '../stores/store';
import { accountRequest } from './account-api';
import { assertCurrentAccount, refreshAccount } from './accounts';

let writing = false;
export async function dispatchWorkspace(command: Command) {
  if (writing) throw new Error('Another change is being saved. Please wait.');
  writing = true;
  try {
    await commitWorkspace(command);
  } finally {
    writing = false;
  }
}
async function commitWorkspace(command: Command) {
  assertCurrentAccount();
  if (!useStore.getState().workspaceReady) throw new Error('Wait for the workspace to load.');
  if (
    command.type === 'employee' ||
    command.type === 'sync' ||
    ((command.type === 'delete' || command.type === 'restore') && command.entity === 'employee')
  )
    throw new Error('Manage accounts from Users and rights.');
  const s = useStore.getState();
  let context: { projectId: string; module: Module; category: string } | undefined;
  if (command.type === 'save') context = command.value;
  else if (command.type === 'receive' || command.type === 'revision')
    context = s.db.entries.find((e) => e.id === command.id);
  const upload = async (file: Attachment) => {
    if (file.uri.startsWith('/api/files/')) return file;
    if (!context) throw new Error('File context is unavailable');
    return (await import('./files')).uploadAttachment(file, context);
  };
  let wire: unknown = command;
  if (command.type === 'save') {
    const v: EntryInput = command.value;
    wire = {
      type: 'save',
      id: command.id,
      value: {
        projectId: v.projectId,
        module: v.module,
        title: v.title,
        description: v.description,
        date: v.date,
        amount: v.amount,
        category: v.category,
        vendor: v.vendor,
        payment: v.payment,
        pettyEmployee: v.pettyEmployee,
        attachment: v.attachment ? await upload(v.attachment) : undefined,
        photos: await Promise.all(v.photos.map(upload)),
        fields: v.fields,
        quantity: v.quantity,
        rate: v.rate,
        number: v.number,
        gfc: v.gfc,
      },
    };
  } else if ((command.type === 'revision' || command.type === 'receive') && command.attachment)
    wire = { ...command, attachment: await upload(command.attachment) };
  const { database } = await accountRequest<{ database: Database }>(
    '/workspace/commands',
    'POST',
    wire,
  );
  // A response for an account that has since logged out must never restore its cache.
  if (
    useStore.getState().session === s.session &&
    useStore.getState().authStatus === 'authenticated'
  )
    useStore.getState().set({ db: database, syncStatus: 'done' });
  if (command.type === 'project') await refreshAccount();
}
