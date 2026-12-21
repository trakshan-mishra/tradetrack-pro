const gramsPerTroyOunce = 31.1034768;
const kilogramsPerPound = 0.45359237;
const litresPerOilBarrel = 158.987294928;
const gigajoulesPerMillionBtu = 1.05505585262;

// Each factor converts the exchange's reference-unit price into the displayed metric-unit price.
export const commodityUnits: Record<string, { unit: string; factor: number }> = {
  'GC=F': { unit: '10 g', factor: 10 / gramsPerTroyOunce },
  'SI=F': { unit: 'kg', factor: 1000 / gramsPerTroyOunce },
  'PL=F': { unit: 'g', factor: 1 / gramsPerTroyOunce },
  'PA=F': { unit: 'g', factor: 1 / gramsPerTroyOunce },
  'CL=F': { unit: 'litre', factor: 1 / litresPerOilBarrel },
  'BZ=F': { unit: 'litre', factor: 1 / litresPerOilBarrel },
  'NG=F': { unit: 'GJ', factor: 1 / gigajoulesPerMillionBtu },
  'HG=F': { unit: 'kg', factor: 1 / kilogramsPerPound },
  'ZW=F': { unit: 'kg', factor: 1 / (60 * kilogramsPerPound) },
  'ZC=F': { unit: 'kg', factor: 1 / (56 * kilogramsPerPound) },
  'ZS=F': { unit: 'kg', factor: 1 / (60 * kilogramsPerPound) },
  'CC=F': { unit: 'kg', factor: 1 / 1000 },
  'KC=F': { unit: 'kg', factor: 1 / kilogramsPerPound },
  'SB=F': { unit: 'kg', factor: 1 / kilogramsPerPound },
  'CT=F': { unit: 'kg', factor: 1 / kilogramsPerPound },
  'LE=F': { unit: 'kg', factor: 1 / kilogramsPerPound },
  'GF=F': { unit: 'kg', factor: 1 / kilogramsPerPound },
};
