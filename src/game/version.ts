export const APP_VERSION = '1.0.0-beta';
export const APP_VERSION_LABEL = 'v1.0.0 Beta';
export const APP_RELEASE_DATE = '2026';

export interface ReleaseChangelogEntry {
  version: string;
  title: string;
  highlights: string[];
}

export const RELEASE_CHANGELOG: ReleaseChangelogEntry[] = [
  {
    version: 'v1.0.0 Beta',
    title: 'První veřejné vydání',
    highlights: [
      'Otevřený pixel-artový svět s 5 biomy, 3 samostatnými třídami (Válečník, Mág, Lučištník) a koncovým soubojem s Pánem zla Malakorem.',
      'Plnohodnotné budování vlastního království (9×7 mřížka budov, hradby, posádky, ekonomika) i správa a dobývání cizích říší.',
      'Reálná diplomacie, spojenectví (spojenci přicházejí na pomoc, nulová friendly-fire na přátele a vlastní jednotky), špionáž, kapitulace a veteránské hodnosti vojáků.',
      'Online WebSocket Co-op & PvP místnosti pro 2–8 hráčů s ochranou proti spamu a nereálnému poškození.',
      'Offline PWA režim (instalace na plochu mobilu i PC) a export/import uložených pozic do JSON souboru.',
    ],
  },
];
