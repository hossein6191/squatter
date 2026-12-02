// Site settings: the registers, the name and lines the site is introduced with, the repository.
//
// DEMO_CONTRACT is the register the site reads and writes: contracts/squatter.py byte for byte, deployed with
// the archive prefix of the commit that holds pages/demo/, so visitors have unused demo names. The evidence
// register is the same code, deployed with the older prefix for the recorded on-chain run; every demo name on
// it is used up. NEXT_PUBLIC_CONTRACT overrides the demo register.

export const DEMO_CONTRACT = "0x05D131fc3a618C01Ce0682468c210448599028DE";
export const EVIDENCE_CONTRACT = "0x0Fe321E1ad7f24e416c26452DFa5Cb56e2b7316a";
export const CODE_SHA256 = "05b550caa432609a99bd4b60ca1c03af171934fd7e8ddf61f1efcf348cabf27f";

export const SITE_NAME = "Squatter";
export const SITE_TAGLINE = "A domain-name dispute read by the network, against a published bad-faith standard, for a bond instead of a filing fee.";
export const SITE_LINE =
  "A mark holder files a complaint against a domain name with a bond; the registrant may answer with the same bond; every GenLayer validator reads the site at that name against seven published questions, and the bonds move on the agreed reading.";

const builtFrom =
  process.env.NEXT_PUBLIC_VERCEL_GIT_PROVIDER === "github" && process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_OWNER && process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_SLUG
    ? `https://github.com/${process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_OWNER}/${process.env.NEXT_PUBLIC_VERCEL_GIT_REPO_SLUG}`
    : "";
export const REPO_URL: string = process.env.NEXT_PUBLIC_REPO_URL || builtFrom || "";

export const contractAddress = (): string => (process.env.NEXT_PUBLIC_CONTRACT || DEMO_CONTRACT).trim();
