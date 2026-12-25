import {makeToken, samePassword} from "../lib/auth.js";

export default async function handler(req, res){
  res.setHeader("Cache-Control", "no-store");
  if(req.method !== "POST") return res.status(405).json({error: "method"});
  const {password} = req.body || {};
  if(!samePassword(password)){ await new Promise(r => setTimeout(r, 600)); return res.status(401).json({error: "wrong"}) }
  res.status(200).json({token: makeToken()});
}
