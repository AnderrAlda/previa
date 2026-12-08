import { decode, FEED_PAGE_SIZE, FEED_SELECT, FeedItem, feedCursor, type FeedCursor } from '@previa/core';
import { useInfiniteQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { useMyId } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { withPhotoUrls } from './photos';

// The check-ins of the people you follow, newest first, a page at a time.
export function useFeed() {
  const me = useMyId();
  return useInfiniteQuery({
    queryKey: ['feed', me],
    initialPageParam: null as FeedCursor | null,
    queryFn: async ({ pageParam }) => {
      const page = decode(
        z.array(FeedItem),
        await supabase.rpc('feed', { ...pageParam, p_limit: FEED_PAGE_SIZE }).select(FEED_SELECT),
      );
      // The cursor comes from the page as the server sent it, before unsigned photos are dropped.
      return { items: await withPhotoUrls(page), next: feedCursor(page) };
    },
    getNextPageParam: (last) => last.next,
    enabled: me !== null,
  });
}
