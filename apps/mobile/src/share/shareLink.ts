import { Share } from 'react-native';

// The system share sheet with the words and the deep link.
export async function shareLink(message: string, url: string): Promise<'shared' | 'copied'> {
  await Share.share({ message: `${message}\n${url}` });
  return 'shared';
}
