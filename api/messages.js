import {put, list, get} from "@vercel/blob";
import crypto from "node:crypto";
import {checkToken, bearer} from "../lib/auth.js";

export const config = {api: {bodyParser: {sizeLimit: "4mb"}}};

async function allBlobs(prefix){
  const out = []; let cursor;
  do { const r = await list({prefix, cursor, limit: 1000}); out.push(...r.blobs); cursor = r.hasMore ? r.cursor : undefined } while(cursor);
  return out;
}
const HIDDEN = "state/hidden.json";
async function hiddenIds(){
  try{ const j = await readJson(HIDDEN); return new Set(Array.isArray(j) ? j : []) }catch(e){ return new Set() }
}
const idOf = pathname => pathname.replace(/^messages\//, "").replace(/\.json$/, "");
async function readJson(pathname){
  const r = await get(pathname, {access: "private"});
  if(!r || r.statusCode !== 200) return null;
  return JSON.parse(await new Response(r.stream).text());
}

export default async function handler(req, res){
  res.setHeader("Cache-Control", "no-store");
  try{
    if(req.method === "POST"){
      const {name, message, photo, selfTest} = req.body || {};
      if(selfTest === true){   // storage check: write + read back under tests/, never shown in the book
        const p = `tests/${Date.now()}.json`;
        await put(p, JSON.stringify({ok: 1}), {access: "private", contentType: "application/json"});
        const back = await readJson(p);
        return res.status(200).json({ok: !!(back && back.ok)});
      }
      const n = String(name || "").trim().slice(0, 60), m = String(message || "").trim().slice(0, 1000);
      if(!n || m.length < 2) return res.status(400).json({error: "empty"});
      const id = Date.now() + "-" + crypto.randomBytes(6).toString("hex");
      let photoPath = "";
      if(typeof photo === "string" && photo.startsWith("data:image/")){
        const [head, b64] = photo.split(",");
        const type = (head.match(/data:(image\/(?:jpeg|png|webp))/) || [])[1] || "image/jpeg";
        const buf = Buffer.from(b64 || "", "base64");
        if(buf.length > 0 && buf.length < 3.5e6){
          const blob = await put(`photos/${id}.${type.split("/")[1].replace("jpeg", "jpg")}`, buf, {access: "private", contentType: type});
          photoPath = blob.pathname;
        }
      }
      await put(`messages/${id}.json`, JSON.stringify({name: n, message: m, photoPath, t: Date.now()}), {access: "private", contentType: "application/json"});
      return res.status(200).json({ok: true});
    }
    if(req.method === "GET"){
      const blobs = (await allBlobs("messages/")).sort((a, b) => a.pathname.localeCompare(b.pathname));
      const hid = await hiddenIds(), tk = bearer(req);
      if(!checkToken(tk)) return res.status(200).json({count: blobs.length, hidden: blobs.map(b => hid.has(idOf(b.pathname)))});
      const items = await Promise.all(blobs.map(b => readJson(b.pathname).then(m => m && {...m, id: idOf(b.pathname), hidden: hid.has(idOf(b.pathname))}).catch(() => null)));
      const messages = items.filter(Boolean).map(({photoPath, ...m}) => photoPath ? {...m, photo: `/api/photo?p=${encodeURIComponent(photoPath)}&t=${encodeURIComponent(tk)}`} : m);
      return res.status(200).json({messages});
    }
    if(req.method === "PATCH"){   // Mona hides a note or brings it back
      if(!checkToken(bearer(req))) return res.status(401).json({error: "auth"});
      const {id, hidden} = req.body || {};
      if(typeof id !== "string" || !/^[\w-]+$/.test(id)) return res.status(400).json({error: "id"});
      const hid = await hiddenIds();
      if(hidden) hid.add(id); else hid.delete(id);
      await put(HIDDEN, JSON.stringify([...hid]), {access: "private", contentType: "application/json", allowOverwrite: true, cacheControlMaxAge: 60});
      return res.status(200).json({ok: true});
    }
    res.status(405).json({error: "method"});
  }catch(e){
    console.error(e);
    res.status(500).json({error: "server"});
  }
}
