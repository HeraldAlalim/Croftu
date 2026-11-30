export const PSEUDONYMS = [
  'Incognito Inker',
  'The Invisible Author',
  'The Silent Scribe',
  'Ghost Reader',
  'Bibliophile Incognito',
  'Covert Chapter',
  'The Unnamed Page',
  'Bookish Phantom',
  'The Cipher',
  'Volume X',
  'Pseudonym Primary',
  'The Masked Margins',
  'Coffee Scout',
  'Wandering Reader',
  'Velvet Bookmark',
  'Curious Chronicler',
  'Serene Scribbler',
  'Cozy Patron',
  'Midnight Quill',
  'Tea & Tome Traveler',
  'Neighborhood Nomad',
  'Flavor Chronicler',
];

export const getRandomPseudonym = () => {
  const index = Math.floor(Math.random() * PSEUDONYMS.length);
  return PSEUDONYMS[index];
};
