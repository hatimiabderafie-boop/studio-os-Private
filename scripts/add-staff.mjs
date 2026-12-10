// Ajoute un membre de l'équipe (compte + accès). Usage :
//   node --env-file=.env.local scripts/add-staff.mjs email@exemple.com "Nom"
import { createClient } from "@supabase/supabase-js";

const [email, nom] = process.argv.slice(2);
if (!email) {
  console.error('Usage : node --env-file=.env.local scripts/add-staff.mjs email "Nom"');
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis.");
  process.exit(1);
}

const admin = createClient(url, key, { auth: { persistSession: false } });
const clean = email.trim().toLowerCase();

const { error: staffErr } = await admin.from("staff").upsert({ email: clean, nom: nom ?? null });
if (staffErr) throw staffErr;

const { error: userErr } = await admin.auth.admin.createUser({ email: clean, email_confirm: true });
if (userErr && !/already/i.test(userErr.message)) throw userErr;

console.log(`OK : ${clean} a accès à Studio OS.`);
