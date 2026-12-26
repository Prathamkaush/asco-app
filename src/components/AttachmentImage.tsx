import { useEffect, useState } from 'react';
import { Image, ImageStyle, StyleProp } from 'react-native';
import { Attachment } from '../domain/models';
import { localAttachment } from '../services/files';
import { Txt } from './ui';
export function AttachmentImage({
  attachment,
  style,
}: {
  attachment: Attachment;
  style: StyleProp<ImageStyle>;
}) {
  const [uri, setUri] = useState('');
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    let local = '';
    void localAttachment(attachment)
      .then((file) => {
        local = file.uri;
        if (active) {
          setUri(file.uri);
          setError(false);
        } else if (local.startsWith('blob:')) URL.revokeObjectURL(local);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      if (local.startsWith('blob:')) URL.revokeObjectURL(local);
    };
  }, [attachment]);
  return error ? (
    <Txt muted>Image unavailable</Txt>
  ) : uri ? (
    <Image accessibilityLabel={attachment.name} source={{ uri }} style={style} />
  ) : (
    <Txt muted>Loading image…</Txt>
  );
}
