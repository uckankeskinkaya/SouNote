import { header } from "./core"; import type { View } from "./main"; const soon = (t: string): View => ({ html: header(t, "Yakında", "#/") });
export const libraryView = () => soon("Kütüphane"); export const textNoteView = (_: string) => soon("Not"); export const viewerView = (_: string) => soon("Belge");
export const writingView = (_: string) => soon("Yazı"); export const speakingView = () => soon("Speaking"); export const listeningView = (_: string) => soon("Dinle");
export const searchView = () => soon("Ara"); export const statsView = () => soon("İstatistik");
