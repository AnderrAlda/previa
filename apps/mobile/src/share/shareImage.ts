import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

// Snapshot the view as a PNG and open the share sheet with it.
export async function shareImage(view: RefObject<ComponentRef<typeof View> | null>, _name: string, title = 'previa'): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('sharing is not available on this device');
  const uri = await captureRef(view, { format: 'png', result: 'tmpfile' });
  await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: title });
}
