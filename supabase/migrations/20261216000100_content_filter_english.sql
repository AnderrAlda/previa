-- The content filter also covers English (#98): the app now speaks English to
-- travellers, so their reviews, names and lists meet the same bar. Same rules
-- as the Spanish list: labels for kinds of people, insults and slurs, never
-- plain swearing about the night. Words with a common innocent meaning in
-- nightlife ("cock and bull", "fag break", "gypsy jazz", "garden hoe", "dyke bar") stay out.
insert into public.blocked_terms (term)
select public.normalize_text(t) from unnest(array[
  -- labels for kinds of people
  'chav', 'chavvy', 'pikey', 'basic bitch', 'thot',
  -- insults
  'wanker', 'tosser', 'twat', 'cunt', 'dickhead', 'knobhead', 'bellend', 'prick',
  'asshole', 'arsehole', 'douchebag', 'motherfucker', 'cocksucker', 'son of a bitch',
  'piece of shit', 'bitch', 'slut', 'whore', 'slag', 'skank',
  -- slurs
  'retard', 'retarded', 'spastic', 'spaz', 'faggot', 'tranny', 'shemale',
  'nigger', 'nigga', 'chink', 'paki', 'spic', 'wetback', 'kike'
]) as t
on conflict do nothing;
