// CRSP884: what each size the AWS wizard offers is, and its estimated on-demand price per hour in USD (Linux). The controller
// holds the same prices for the monthly limit (internal/aws/fleet.go); these are shown as estimates.
export const SIZE_FACTS: Readonly<
  Record<string, { cpus: number; gb: number; usd: number }>
> = {
  'c7a.large': { cpus: 2, gb: 4, usd: 0.1027 },
  'c7a.xlarge': { cpus: 4, gb: 8, usd: 0.2053 },
  'c7a.2xlarge': { cpus: 8, gb: 16, usd: 0.4106 },
  'c7g.large': { cpus: 2, gb: 4, usd: 0.0725 },
  'c7g.xlarge': { cpus: 4, gb: 8, usd: 0.145 },
  'c7g.2xlarge': { cpus: 8, gb: 16, usd: 0.29 },
};
