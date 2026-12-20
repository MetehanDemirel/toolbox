/** GS1 mod-10 check digit for EAN-8/13, UPC-A and ITF-14 bodies (without the check digit). */
export function eanCheckDigit(body: string): number {
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    // Weights alternate 3,1,… starting from the rightmost digit of the body.
    const w = (body.length - i) % 2 === 1 ? 3 : 1;
    sum += Number(body[i]) * w;
  }
  return (10 - (sum % 10)) % 10;
}
