// The Web Share API where the browser has it (phones); otherwise the link goes to the clipboard.
export async function shareLink(message: string, url: string): Promise<'shared' | 'copied'> {
  if (typeof navigator.share === 'function') {
    await navigator.share({ text: message, url });
    return 'shared';
  }
  await navigator.clipboard.writeText(`${message}\n${url}`);
  return 'copied';
}
