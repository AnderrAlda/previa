import { Image, type ImageStyle, type ViewStyle } from 'react-native';
import { FilmSlot } from './FilmSlot';
import { venueThumb } from './identity';
import { Text } from './Text';

// A venue's miniature: its newest photo, or the venue's initial stamped on an empty film frame,
// so a place nobody has shot yet reads as waiting for a photo, not as a broken image.
// Decorative: the row it sits in carries the name.
export function VenueThumb({ cover, name, style }: { cover: string | null | undefined; name: string; style: ViewStyle & ImageStyle }) {
  const content = venueThumb(cover, name);
  if ('photo' in content) {
    return <Image source={{ uri: content.photo }} style={style} resizeMode="cover" accessible={false} />;
  }
  return (
    <FilmSlot style={style}>
      {content.initial === null ? null : (
        <Text variant="headline" tone="muted" testID="venue-thumb-initial">
          {content.initial}
        </Text>
      )}
    </FilmSlot>
  );
}
