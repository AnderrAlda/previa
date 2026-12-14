import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

// The browser has no share sheet for files everywhere: snapshot the view and download the PNG.
export async function shareImage(view: RefObject<ComponentRef<typeof View> | null>, name: string, _title?: string): Promise<void> {
  const uri = await captureRef(view, { format: 'png', result: 'data-uri' });
  const a = document.createElement('a');
  a.href = uri;
  a.download = `${name}.png`;
  a.click();
}
