/** Every file Hearthbook writes carries a format and a format version (docs/DATENMODELL.md, rule 3). */
export const FILE_FORMAT_VERSION = 1;

export const FILE_FORMATS = {
  campaign: 'hearthbook.campaign',
  package: 'hearthbook.package',
  library: 'hearthbook.library',
  character: 'hearthbook.character',
} as const;
