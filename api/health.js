export default function handler(req, res){
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ok: true, storage: !!process.env.BLOB_READ_WRITE_TOKEN, login: true});
}
