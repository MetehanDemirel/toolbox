// Small demo dataset so the playground is useful before any file is dropped (2023 TÜİK ADNKS, rounded).
export const sampleIller = [
  { il: 'İstanbul', bolge: 'Marmara', nufus: 15655924, plaka: 34 },
  { il: 'Ankara', bolge: 'İç Anadolu', nufus: 5803482, plaka: 6 },
  { il: 'İzmir', bolge: 'Ege', nufus: 4479525, plaka: 35 },
  { il: 'Bursa', bolge: 'Marmara', nufus: 3214571, plaka: 16 },
  { il: 'Antalya', bolge: 'Akdeniz', nufus: 2696249, plaka: 7 },
  { il: 'Konya', bolge: 'İç Anadolu', nufus: 2320241, plaka: 42 },
  { il: 'Adana', bolge: 'Akdeniz', nufus: 2270298, plaka: 1 },
  { il: 'Şanlıurfa', bolge: 'Güneydoğu Anadolu', nufus: 2213964, plaka: 63 },
  { il: 'Gaziantep', bolge: 'Güneydoğu Anadolu', nufus: 2164134, plaka: 27 },
  { il: 'Kocaeli', bolge: 'Marmara', nufus: 2102907, plaka: 41 },
  { il: 'Mersin', bolge: 'Akdeniz', nufus: 1938389, plaka: 33 },
  { il: 'Diyarbakır', bolge: 'Güneydoğu Anadolu', nufus: 1818133, plaka: 21 },
  { il: 'Hatay', bolge: 'Akdeniz', nufus: 1544640, plaka: 31 },
  { il: 'Manisa', bolge: 'Ege', nufus: 1475716, plaka: 45 },
  { il: 'Kayseri', bolge: 'İç Anadolu', nufus: 1445683, plaka: 38 },
  { il: 'Samsun', bolge: 'Karadeniz', nufus: 1377546, plaka: 55 },
  { il: 'Trabzon', bolge: 'Karadeniz', nufus: 825117, plaka: 61 },
  { il: 'Erzurum', bolge: 'Doğu Anadolu', nufus: 749754, plaka: 25 },
];

export const sampleQuery = `-- Ctrl+Enter ile çalıştır
SELECT bolge,
       COUNT(*)            AS il_sayisi,
       SUM(nufus)          AS toplam_nufus,
       ROUND(AVG(nufus))   AS ortalama
FROM iller
GROUP BY bolge
ORDER BY toplam_nufus DESC;`;
