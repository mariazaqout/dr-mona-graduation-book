import crypto from "node:crypto";

// Mona's password is stored only as a salted scrypt hash (set MONA_PASSWORD in Vercel to override it).
const PASS_HASH = "f35efde064dd04fcedc0e372e8eb16f2:e9113ba6dd1d0fb16aa7defc7e47acda1f5574575068275f73f3210cb2d578af";

const secret = () => crypto.createHash("sha256").update("mona-token:" + (process.env.TOKEN_SECRET || process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID || "")).digest("hex");

export function makeToken(days = 30){
  const exp = Date.now() + days * 864e5;
  const sig = crypto.createHmac("sha256", secret()).update("mona:" + exp).digest("hex");
  return exp + "." + sig;
}

export function checkToken(token){
  if(!token) return false;
  const [exp, sig] = String(token).split(".");
  if(!exp || !sig || Number(exp) < Date.now()) return false;
  const good = crypto.createHmac("sha256", secret()).update("mona:" + exp).digest("hex");
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}

export function samePassword(given){
  if(typeof given !== "string" || !given) return false;
  if(process.env.MONA_PASSWORD){
    const a = crypto.createHash("sha256").update(given).digest(), b = crypto.createHash("sha256").update(process.env.MONA_PASSWORD).digest();
    return crypto.timingSafeEqual(a, b);
  }
  const [salt, hash] = PASS_HASH.split(":");
  const got = crypto.scryptSync(given, Buffer.from(salt, "hex"), 32, {N: 2 ** 15, r: 8, p: 1, maxmem: 2 ** 26});
  return crypto.timingSafeEqual(got, Buffer.from(hash, "hex"));
}

export const bearer = req => (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
