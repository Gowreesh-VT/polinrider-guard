import type { Rule } from "../types.js";
import { asText } from "../text.js";

// Written in pieces so this repository does not flag its own source.
const WALLET = "0x3b1574417524c11a7403c4b232" + "CAcBb320CceBC6";
// other chains the same loader has been seen reading from; each name is split so this file does not match itself
const CHAIN_READ = new RegExp(["eth_getTransaction" + "ByHash", "getAddress" + "Transactions", "api\\.eth" + "plorer\\.io", "api\\.tron" + "grid", "apto" + "slabs", "ether" + "scan\\.io/api", "bsc" + "scan\\.com/api"].join("|"));
const DECODE_INPUT = /bytes\.fromhex|binascii\.unhexlify|codecs\.decode\([^)]*hex/;
// `subprocess.run(["node", ...])`, the same through an import alias (`_sp.run`), `Popen([...])` or `os.system("node ...")`
const RUN_NODE = /\b\w+\.(?:run|Popen|call|check_call|check_output)\s*\(\s*\[?\s*["']node["']|\bPopen\s*\(\s*\[?\s*["']node["']|\bos\.(?:system|popen)\s*\(\s*f?["']\s*node\b/;

/**
 * The Python variant: a module that reads a transaction from a blockchain, decodes its input as JavaScript and
 * runs it with node. Reading a chain is common; reading it and then running the decoded bytes with node is not.
 */
export const pythonChainLoader: Rule = {
  id: "python-chain-loader",
  severity: "high",
  check(file) {
    if (!/\.py$/i.test(file.path)) return [];
    const text = asText(file);
    if (!text) return [];
    if (text.includes(WALLET))
      return [{ rule: this.id, severity: this.severity, path: file.path, evidence: "contains the wallet address the Python loader reads its code from" }];
    if (CHAIN_READ.test(text) && DECODE_INPUT.test(text) && RUN_NODE.test(text))
      return [{ rule: this.id, severity: this.severity, path: file.path, evidence: "reads a blockchain transaction, decodes it and runs the result with node" }];
    return [];
  },
};
