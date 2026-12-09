// pdf.js işçisi: önce eksik özellikler tamamlanır, sonra işçi yüklenir (Safari, eski tarayıcılar).
import "./polyfills";
import "pdfjs-dist/legacy/build/pdf.worker.mjs";
