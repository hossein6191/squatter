// Deploys the site's demo register: the repository's contracts/squatter.py, byte for byte, with the archive
// prefix of the commit that holds pages/demo/. Run by hand, once, from web/:
//
//   DEMO_KEY=0x... node tools/deploy-demo-register.mjs
//
// It signs from the demo key's "holder" account (funded from Studio's faucet when low), carries the fees
// quoted by estimateTransactionFees, waits for FINALIZED and FINISHED_WITH_RETURN, reads the code back with
// gen_getContractCode and refuses to call it a success unless it is the repository file byte for byte. The
// key is never printed.

import { createAccount, createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { getAddress } from "viem";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { deriveAll, keyProblem } from "../lib/demo-key.ts";
import { DEMO_PREFIX } from "../lib/demo-names.ts";

const RPC = "https://studio.genlayer.com/api";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (b) => createHash("sha256").update(b).digest("hex");
const rpc = async (method, params) => {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
      const j = await r.json();
      if (j.error) throw new Error(method + ": " + JSON.stringify(j.error).slice(0, 160));
      return j.result;
    } catch (e) {
      if (i >= 8) throw e;
      await sleep(5000);
    }
  }
};

const problem = keyProblem(process.env.DEMO_KEY);
if (problem) {
  console.log("DEMO_KEY: " + problem);
  process.exit(2);
}
const holder = deriveAll(process.env.DEMO_KEY).holder;
const account = createAccount(holder.key);
const client = createClient({ chain: studionet, account });
const file = readFileSync(new URL("../../contracts/squatter.py", import.meta.url));

const page = await fetch(DEMO_PREFIX + "lumarro-support.example/index.html");
if (!page.ok) {
  console.log(DEMO_PREFIX + " does not serve the demo pages; push them first");
  process.exit(2);
}
const balance = async () => BigInt((await rpc("eth_getBalance", [holder.address, "latest"])) || "0x0");
if ((await balance()) < 5n * 10n ** 18n) {
  await rpc("sim_fundAccount", { account_address: getAddress(holder.address), amount: 50e18 });
  for (let i = 0; i < 20 && (await balance()) < 5n * 10n ** 18n; i++) await sleep(3000);
}
const q = await client.estimateTransactionFees({ leaderTimeunitsAllocation: 600n, validatorTimeunitsAllocation: 600n });
const fees = { distribution: q.distribution, feeValue: q.feeValue };
console.log(`deploying from the holder account ${getAddress(holder.address)} with the prefix ${DEMO_PREFIX}`);
const hash = await client.deployContract({ code: file.toString("utf8"), args: [DEMO_PREFIX], leaderOnly: false, fees });
console.log("tx " + hash);
let tx;
for (let i = 0; i < 300; i++) {
  await sleep(4000);
  tx = await rpc("eth_getTransactionByHash", [hash]);
  if (["FINALIZED", "CANCELED", "UNDETERMINED"].includes(tx?.status)) break;
}
const address = tx?.data?.contract_address || tx?.to_address || "";
console.log(`status ${tx?.status} ${tx?.txExecutionResultName || ""}  address ${address}`);
if (tx?.status !== "FINALIZED" || tx?.txExecutionResultName !== "FINISHED_WITH_RETURN" || !address) process.exit(1);
let code = null;
for (let i = 0; i < 20 && !code; i++) {
  try {
    code = Buffer.from(String(await rpc("gen_getContractCode", [address])), "base64");
  } catch {
    await sleep(6000);
  }
}
const same = !!code && Buffer.compare(code, file) === 0;
console.log(`code ${code?.length} bytes, sha256 ${code ? sha(code) : "-"}; file ${file.length} bytes, sha256 ${sha(file)}; identical ${same}`);
const stats = JSON.parse(String(await client.readContract({ address, functionName: "stats", args: [] })));
console.log("archive_prefix " + stats.archive_prefix);
process.exit(same && stats.archive_prefix === DEMO_PREFIX ? 0 : 1);
