import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import { Attachment, Entry, Module } from '../domain/models';
import { assert, money, requireEntryAccess, uid } from '../domain/engine';
import { service } from './local';
import { canPerformAction } from '../domain/permissions';
import { accountRequest, accountFile } from './account-api';
import { uploadPayload } from './upload-payload';

export async function uploadAttachment(
  file: Attachment,
  context: { projectId: string; module: Module; category: string },
) {
  const blob = Platform.OS === 'web' ? await (await fetch(file.uri)).blob() : undefined;
  const base64 = blob
    ? await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      })
    : await new File(file.uri).base64();
  return (
    await accountRequest<{ attachment: Attachment }>(
      '/files',
      'POST',
      uploadPayload(context, file, base64),
    )
  ).attachment;
}
export async function localAttachment(file: Attachment, share = false): Promise<Attachment> {
  if (!file.uri.startsWith('/api/files/')) return file;
  const content = await accountFile(file.uri + (share ? '?share=1' : ''));
  const safeType = [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
  ].includes(file.type)
    ? file.type
    : 'application/octet-stream';
  const blob = new Blob([content], { type: safeType });
  if (Platform.OS === 'web') return { ...file, uri: URL.createObjectURL(blob) };
  const target = new File(
    directory(),
    `${uid('download')}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
  );
  target.create();
  target.write(new Uint8Array(await blob.arrayBuffer()));
  return { ...file, uri: target.uri };
}

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
function directory() {
  const dir = new Directory(Paths.document, 'asco-files');
  dir.create({ intermediates: true, idempotent: true });
  return dir;
}
async function persistent(uri: string, name: string, type: string, size = 0): Promise<Attachment> {
  assert(size <= 10 * 1024 * 1024, 'Choose a file under 10 MB');
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    assert(blob.size <= 10 * 1024 * 1024, 'Choose a file under 10 MB');
    const data = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
    return { uri: data, name, type, size: blob.size };
  }
  const target = new File(directory(), `${uid('file')}-${name.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
  new File(uri).copy(target);
  return { uri: target.uri, name, type, size: target.size };
}
export async function chooseFile() {
  const result = await DocumentPicker.getDocumentAsync({
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return undefined;
  const f = result.assets[0];
  return persistent(f.uri, f.name, f.mimeType || 'application/octet-stream', f.size);
}
export async function choosePhoto() {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.7,
  });
  if (result.canceled) return undefined;
  const f = result.assets[0];
  return persistent(
    f.uri,
    f.fileName || `${uid('photo')}.jpg`,
    f.mimeType || 'image/jpeg',
    f.fileSize,
  );
}
export async function takePhoto() {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted)
    throw new Error('Camera access is required. Allow camera access in your device settings.');
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.7,
    allowsEditing: false,
    exif: false,
  });
  if (result.canceled) return undefined;
  const photo = result.assets[0];
  return persistent(
    photo.uri,
    photo.fileName || `${uid('invoice')}.jpg`,
    photo.mimeType || 'image/jpeg',
    photo.fileSize,
  );
}
function downloadWeb(file: Attachment) {
  const link = document.createElement('a');
  link.href = file.uri;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
export async function openAttachment(file: Attachment, share = false) {
  const originalUri = file.uri;
  file = await localAttachment(file, share);
  if (Platform.OS === 'web' && originalUri.startsWith('/api/files/'))
    setTimeout(() => URL.revokeObjectURL(file.uri), 60000);
  if (/\.dwg$/i.test(file.name) && !share)
    throw new Error(
      'DWG files require a compatible external viewer. Use Share / Download to open in another app.',
    );
  if (Platform.OS === 'web') {
    if (share) {
      downloadWeb(file);
      return;
    }
    const blob = await (await fetch(file.uri)).blob();
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return;
  }
  const native = new File(file.uri);
  assert(native.exists, 'File unavailable. Please upload it again.');
  if (!share && (await native.canPreview({ mimeType: file.type }))) {
    await native.preview({ mimeType: file.type });
    return;
  }
  assert(await Sharing.isAvailableAsync(), 'Sharing is unavailable on this device');
  await Sharing.shareAsync(file.uri, { mimeType: file.type, dialogTitle: file.name });
}
/** Small valid ASCII PDF for offline seeded documents and schematic drawing revisions. */
function samplePdf(entry: Entry, revision?: number) {
  const label = (s: string) => s.replace(/[^\x20-\x7E]/g, '-').replace(/[()\\]/g, '\\$&');
  let stream = `0.10 0.33 0.86 rg 40 748 515 54 re f 1 1 1 rg BT /F1 22 Tf 58 769 Td (ASCO SITES) Tj ET\n0.09 0.10 0.14 rg BT /F1 16 Tf 40 710 Td (${label(entry.number + ' ' + entry.title)}) Tj ET\nBT /F1 10 Tf 40 685 Td (${label(entry.category)} - Revision R${revision ?? entry.revision}) Tj ET\nBT /F1 10 Tf 40 665 Td (Haridwar | Local demonstration sample) Tj ET\n`;
  if (entry.module === 'drawings') {
    stream +=
      '0.10 0.33 0.86 RG 2 w 65 285 460 330 re S 65 450 m 525 450 l S 295 285 m 295 615 l S 65 370 m 295 370 l S 400 450 m 400 615 l S\n';
    for (const [labelText, x, y] of [
      ['LIVING', 135, 520],
      ['BEDROOM', 330, 535],
      ['SERVICES', 420, 520],
      ['KITCHEN', 140, 395],
      ['ENTRY', 150, 320],
      ['WORK AREA', 370, 365],
    ] as const)
      stream += `BT /F1 10 Tf ${x} ${y} Td (${labelText}) Tj ET\n`;
    stream +=
      'BT /F1 10 Tf 65 250 Td (SCHEMATIC ONLY - NOT TO SCALE - NOT FOR CONSTRUCTION) Tj ET\n';
  } else {
    const lines = [
      entry.description,
      'Project: Haridwar residential development',
      'Scope: RCC structure, masonry and associated site works',
      'Reference: ASCO/HW/2026/' + entry.id,
      'Contractor: ASCO Civil Works',
      'Reviewed by: Project administration',
      'This is a sample record for demonstration purposes.',
    ];
    lines.forEach((line, i) => {
      stream += `BT /F1 11 Tf 40 ${620 - i * 32} Td (${label(line).slice(0, 85)}) Tj ET\n`;
    });
  }
  stream +=
    '0.45 0.45 0.45 rg BT /F1 9 Tf 40 70 Td (ASCO Sites | Client demonstration | Sample document) Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
    .slice(1)
    .map((o) => String(o).padStart(10, '0') + ' 00000 n \n')
    .join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return pdf;
}
export function sampleAttachment(entry: Entry, revision?: number): Attachment {
  const name = `${entry.number || entry.id}-R${revision ?? entry.revision}.pdf`;
  const pdf = samplePdf(entry, revision);
  if (Platform.OS === 'web')
    return {
      name,
      uri: `data:application/pdf;base64,${btoa(pdf)}`,
      size: pdf.length,
      type: 'application/pdf',
    };
  const file = new File(directory(), name);
  if (!file.exists) {
    file.create();
    file.write(pdf);
  }
  return { name, uri: file.uri, size: file.size, type: 'application/pdf' };
}
export async function openEntryFile(id: string, share = false, revision?: number) {
  const entry = service.getDatabase().entries.find((e) => e.id === id);
  assert(entry, 'Entry not found');
  requireEntryAccess(service.getUser(), entry, share ? 'share' : 'view');
  const older =
    revision === undefined ? undefined : entry.revisions.find((r) => r.revision === revision);
  if (revision !== undefined) assert(older, 'Revision not found');
  const attachment = revision === undefined ? entry.attachment : older?.attachment;
  assert(attachment || entry.fields.sample === 'true', 'File unavailable');
  await openAttachment(attachment || sampleAttachment(entry, revision), share);
}
export async function exportExpenses(projectId: string, entries: Entry[]) {
  const user = service.getUser();
  assert(canPerformAction(user, projectId, 'expense', 'export'));
  const actual = entries
    .map((e) => service.getDatabase().entries.find((x) => x.id === e.id))
    .filter((e): e is Entry => !!e);
  actual.forEach((e) => {
    assert(e.module === 'expense' && e.projectId === projectId, 'Invalid export record');
    requireEntryAccess(user, e, 'export');
  });
  const quote = (s: string | number) =>
    `"${String(s)
      .replace(/^[=+@\-\t\r]/, "'$&")
      .replace(/"/g, '""')}"`;
  const csv =
    '\uFEFF' +
    [
      ['ID', 'Title', 'Date', 'Category', 'Vendor', 'Amount INR', 'Payment', 'Status'],
      ...actual.map((e) => [
        e.id,
        e.title,
        e.date,
        e.category,
        e.vendor,
        (e.amount / 100).toFixed(2),
        e.payment,
        e.status,
      ]),
    ]
      .map((row) => row.map(quote).join(','))
      .join('\r\n');
  const name = `ASCO-${projectId}-expenses.csv`;
  if (Platform.OS === 'web') {
    const uri = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    downloadWeb({ name, uri, type: 'text/csv', size: csv.length });
    setTimeout(() => URL.revokeObjectURL(uri), 60000);
    return;
  }
  const file = new File(directory(), `${uid('export')}-${name}`);
  file.create();
  file.write(csv);
  await openAttachment({ name, uri: file.uri, type: 'text/csv', size: file.size }, true);
}
export async function exportDpr(id: string) {
  const db = service.getDatabase();
  const e = db.entries.find((x) => x.id === id);
  assert(e && e.module === 'dpr', 'Report not found');
  requireEntryAccess(service.getUser(), e, 'share');
  const p = db.projects.find((x) => x.id === e.projectId)!;
  const images: string[] = [];
  for (const remotePhoto of e.photos) {
    const photo = await localAttachment(remotePhoto, true);
    images.push(
      Platform.OS === 'web'
        ? photo.uri
        : `data:${photo.type};base64,${await new File(photo.uri).base64()}`,
    );
  }
  const html = `<html><head><meta charset="utf-8"/><style>body{font-family:Arial,sans-serif;color:#171A24;padding:28px}header{background:#1954DB;color:white;padding:24px}h1{font-size:26px}table{width:100%;border-collapse:collapse}td{padding:12px;border-bottom:1px solid #ddd}img{max-width:100%;max-height:320px}footer{margin-top:32px;color:#6B7280}</style></head><body><header><h1>ASCO SITES</h1>DAILY PROGRESS REPORT</header><h2>${escapeHtml(p.name)}</h2><p>${escapeHtml(p.location)} · ${escapeHtml(e.date)} · ${escapeHtml(e.status)}</p><h3>Work completed today</h3><p>${escapeHtml(e.title)}</p><table>${Object.entries(
    e.fields,
  )
    .map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`)
    .join(
      '',
    )}</table><h3>Site photographs</h3>${images.map((uri) => `<img src="${escapeHtml(uri)}"/>`).join('')}<footer>${escapeHtml(e.id)} · Prepared by ${escapeHtml(db.employees.find((x) => x.id === e.createdBy)?.name || e.createdBy)}<br/>ASCO Sites • Shared workspace report</footer></body></html>`;
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  const printed = await Print.printToFileAsync({ html });
  const file = await persistent(printed.uri, `${e.id}.pdf`, 'application/pdf');
  await openAttachment(file, true);
}
export const entryAmount = (e: Entry) =>
  e.module === 'expense'
    ? money(e.amount)
    : e.module === 'indent'
      ? `${e.quantity} ${e.fields.unit}`
      : '';
