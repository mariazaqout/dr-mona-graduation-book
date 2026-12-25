import {get} from "@vercel/blob";
import {checkToken} from "../lib/auth.js";

export default async function handler(req, res){
  const p = String(req.query.p || ""), t = String(req.query.t || "");
  if(!checkToken(t)) return res.status(401).end();
  if(!/^photos\/[\w.-]+$/.test(p)) return res.status(400).end();
  try{
    const r = await get(p, {access: "private"});
    if(!r || r.statusCode !== 200) return res.status(404).end();
    const buf = Buffer.from(await new Response(r.stream).arrayBuffer());
    res.setHeader("Content-Type", /^image\/(jpeg|png|webp)$/.test(r.blob.contentType) ? r.blob.contentType : "application/octet-stream");
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.status(200).send(buf);
  }catch(e){ res.status(500).end() }
}
