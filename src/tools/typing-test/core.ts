export interface TypingStats {
  wpm: number;
  rawWpm: number;
  accuracy: number;
  correctChars: number;
  errors: number;
}

/** Standard WPM: (correct characters / 5) per minute; raw counts every typed character. */
export function typingStats(target: string, typed: string, ms: number): TypingStats {
  let correct = 0;
  for (let i = 0; i < typed.length; i++) if (typed[i] === target[i]) correct++;
  const min = Math.max(ms, 1) / 60000;
  return {
    wpm: correct / 5 / min,
    rawWpm: typed.length / 5 / min,
    accuracy: typed.length ? correct / typed.length : 1,
    correctChars: correct,
    errors: typed.length - correct,
  };
}

export const TR_WORDS =
  'bir ve bu için ile çok daha olan gibi ama sonra kadar her şey ne zaman iyi yeni büyük gün yıl iş ev yol su göz el baş kapı yüz söz ses renk hava deniz şehir köy okul kitap kalem masa çay kahve ekmek simit sabah akşam gece yarın bugün dün hızlı yavaş güzel temiz sıcak soğuk açık kapalı uzun kısa genç yaşlı mutlu sakin dikkat zor kolay doğru yanlış aile arkadaş öğretmen öğrenci doktor sokak araba otobüs tren uçak bilgisayar telefon ekran klavye pencere düşünce fikir hikaye müzik oyun spor futbol yemek bahçe ağaç çiçek kuş kedi köpek güneş yağmur kar rüzgar bulut toprak taş dağ orman göl nehir köprü harita yolculuk mektup haber cevap soru sayı saat dakika hafta ay mevsim bahar yaz sonbahar kış'.split(' ');

export const EN_WORDS =
  'the of and to in is you that it he was for on are as with his they at be this have from or one had by word but not what all were we when your can said there use an each which she do how their if will up other about out many then them these so some her would make like him into time has look two more write go see number no way could people my than first water been call who oil its now find long down day did get come made may part over new sound take only little work know place year live me back give most very after thing our just name good sentence man think say great where help through much before line right too mean old any same tell boy follow came want show also around form three small set put end does another well large must big even such because turn here why ask went men read need land different home us move try kind hand picture again change off play spell air away animal house point page letter mother answer found study still learn should world high every near add food between own below country plant last school father keep tree never start city earth eye light thought head under story saw left few while along might close something seem next hard open example begin life always those both paper together got group often run important until children side feet car mile night walk white sea began grow took river four carry state once book hear stop without second later miss idea enough eat face watch far really almost let above girl sometimes mountain cut young talk soon list song being leave family'.split(' ');

export function randomWords(list: string[], n: number, rand = Math.random): string {
  return Array.from({ length: n }, () => list[Math.floor(rand() * list.length)]).join(' ');
}
