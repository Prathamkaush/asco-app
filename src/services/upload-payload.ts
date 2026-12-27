import { Attachment, EntryInput } from '../domain/models';

// Uploads may receive a complete entry at runtime. Never spread that entry into
// the strict file endpoint: report fields and local photo URIs do not belong there.
export function uploadPayload(
  context: Pick<EntryInput, 'projectId' | 'module' | 'category'>,
  file: Pick<Attachment, 'name' | 'type'>,
  base64: string,
) {
  return {
    projectId: context.projectId,
    module: context.module,
    category: context.category,
    name: file.name,
    type: file.type,
    base64,
  };
}
