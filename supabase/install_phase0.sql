-- Studio OS — installation complète (Phases 0 → 3). À coller tel quel dans Supabase → SQL Editor → Run.
-- Généré depuis supabase/migrations/. Ne pas modifier ici.

-- Studio OS — schéma initial (CLAUDE.md §5).
-- La base démarre vide : aucun projet, aucun client (règle §2.7).
-- Accès : uniquement l'équipe (table staff). Le portail client passe par le serveur avec un token signé.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Équipe autorisée (Abderafie + Zakaria)
-- ---------------------------------------------------------------------------
create table public.staff (
  email text primary key check (email = lower(email)),
  nom text,
  created_at timestamptz not null default now()
);

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff s
    where s.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_staff() from public;
grant execute on function public.is_staff() to authenticated;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Clients & projets
-- ---------------------------------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  ville text,
  contact text,
  telephone text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  client_id uuid references public.clients (id) on delete set null,
  livrable text not null check (livrable in (
    'walkthrough', 'brand_film', 'offre', 'ugc', 'branding', 'rendu_reel', 'plan_3d', 'site'
  )),
  format text not null default '16:9' check (format in ('16:9', '9:16')),
  test boolean not null default true,
  plafond numeric(10, 2) not null default 0 check (plafond >= 0),
  ville text,
  preset text,
  look text,
  objectif text,
  audience text,
  faits text,
  finitions text,
  plan_path text,
  plan_sheet text,
  path_img text,
  path_ok boolean not null default false,
  final_path text,
  final_name text,
  montant numeric(12, 2),
  taxe text check (taxe in ('HT', 'TTC')),
  encaisse numeric(12, 2) not null default 0,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_client_idx on public.projects (client_id);

create table public.refs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  path text not null,
  label text not null,
  ordre smallint not null check (ordre between 1 and 8),
  created_at timestamptz not null default now(),
  unique (project_id, ordre)
);

create table public.shots (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  n smallint not null check (n >= 1),
  scene text,
  action text,
  move text,
  move_preview_path text,
  src_path text,
  img_path text,
  hf_img_id text,
  prompt_img text,
  valid_me boolean not null default false,
  valid_client boolean not null default false,
  chain boolean not null default false,
  clip_path text,
  hf_clip_id text,
  method text check (method in ('A', 'B')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, n)
);

-- ---------------------------------------------------------------------------
-- Jobs, logs, dépense
-- ---------------------------------------------------------------------------
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  action text not null check (action in ('plan3d', 'images', 'videos', 'montage')),
  shot_ids uuid[] not null default '{}',
  statut text not null default 'demandé' check (statut in ('demandé', 'en cours', 'terminé', 'bloqué', 'erreur')),
  raison text,
  cout numeric(10, 2) not null default 0,
  tentatives smallint not null default 0,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index jobs_queue_idx on public.jobs (statut, created_at);
create index jobs_project_idx on public.jobs (project_id);

create table public.job_logs (
  id bigint generated always as identity primary key,
  job_id uuid not null references public.jobs (id) on delete cascade,
  at timestamptz not null default now(),
  ligne text not null
);
create index job_logs_job_idx on public.job_logs (job_id, at);

create table public.spend (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  job_id uuid references public.jobs (id) on delete set null,
  etape text not null,
  moteur text not null,
  credits numeric(10, 2) not null check (credits >= 0),
  estime numeric(10, 2),
  at timestamptz not null default now()
);
create index spend_project_idx on public.spend (project_id);

-- ---------------------------------------------------------------------------
-- Bibliothèque & journal
-- ---------------------------------------------------------------------------
create table public.library (
  id text primary key,
  kind text not null check (kind in ('preset', 'look', 'prompt', 'ref', 'outil', 'regle')),
  titre text not null,
  statut text,
  body text not null default '',
  lien text,
  ordre integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index library_kind_idx on public.library (kind, ordre);

create table public.journal (
  id uuid primary key default gen_random_uuid(),
  date date not null default current_date,
  type text not null check (type in ('défaut', 'retour client', 'idée', 'outil', 'veille')),
  statut text not null default 'proposé' check (statut in ('proposé', 'validé', 'appliqué', 'rejeté')),
  source text,
  section text,
  project_id uuid references public.projects (id) on delete set null,
  texte text not null,
  cause text,
  action text,
  lien text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index journal_date_idx on public.journal (date desc);

-- ---------------------------------------------------------------------------
-- Portail client
-- ---------------------------------------------------------------------------
create table public.client_reviews (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(24), 'hex'),
  expires_at timestamptz not null default now() + interval '14 days',
  created_at timestamptz not null default now()
);

create table public.review_events (
  id uuid primary key default gen_random_uuid(),
  review_id uuid references public.client_reviews (id) on delete set null,
  shot_id uuid not null references public.shots (id) on delete cascade,
  decision text not null check (decision in ('validé', 'à revoir')),
  commentaire text,
  at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Réglages (une seule ligne)
-- ---------------------------------------------------------------------------
create table public.settings (
  id boolean primary key default true check (id),
  agent_name text,
  agent_logo_path text,
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (true);

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
create trigger clients_touch before update on public.clients for each row execute function public.touch_updated_at();
create trigger projects_touch before update on public.projects for each row execute function public.touch_updated_at();
create trigger shots_touch before update on public.shots for each row execute function public.touch_updated_at();
create trigger library_touch before update on public.library for each row execute function public.touch_updated_at();
create trigger journal_touch before update on public.journal for each row execute function public.touch_updated_at();
create trigger settings_touch before update on public.settings for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security : tout pour l'équipe, rien pour les autres.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'clients', 'projects', 'refs', 'shots', 'jobs', 'job_logs', 'spend',
    'library', 'journal', 'client_reviews', 'review_events', 'settings'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy staff_all on public.%I for all to authenticated using (public.is_staff()) with check (public.is_staff())',
      t
    );
  end loop;
end $$;

alter table public.staff enable row level security;
create policy staff_read on public.staff for select to authenticated using (public.is_staff());

-- ---------------------------------------------------------------------------
-- Stockage : un bucket privé pour tous les fichiers des projets.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('studio', 'studio', false)
on conflict (id) do nothing;

create policy studio_staff_select on storage.objects for select to authenticated
  using (bucket_id = 'studio' and public.is_staff());
create policy studio_staff_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'studio' and public.is_staff());
create policy studio_staff_update on storage.objects for update to authenticated
  using (bucket_id = 'studio' and public.is_staff());
create policy studio_staff_delete on storage.objects for delete to authenticated
  using (bucket_id = 'studio' and public.is_staff());

-- Statut en direct (Realtime) pour les jobs et les shots.
alter publication supabase_realtime add table public.jobs, public.job_logs, public.shots;

-- Seed de la bibliothèque (généré par scripts/gen_library_seed.py depuis reference/library_seed.json).
-- Seule donnée pré-remplie autorisée (CLAUDE.md §2.7).
insert into public.library (id, kind, titre, statut, body, lien, ordre) values
  ('wf_seq', 'regle', 'Séquence maîtresse 0–12', 'AV-WF-01 §2.3', '0 GO · 1 Preflight (§4.2) · 2 Lecture des sources (plan §9) · 3 Formulaire Q1–Q8 · 4 Message card + script, 3 ouvertures notées /10 (≥ 8) · 5 Timing (voix ou beat map) · 6 Storyboard → GO · 7 Images finales (Realism + Humans) · 8 Animatic · 9 Motion par tier · 10 Montage cloud (FFmpeg + Chromium) · 11 Finition & QC (§19) · 12 Livraison (§20)
Livrables images seules (Track D, E) : 0 · 1 · 2 · 3 · 6 · 7 · 11 · 12.
Arrêts : uniquement ceux du §2.4.
Dépense (§4.3) : estimation avant chaque appel, journal, avis à 80 %, hors plafond = arrêt.
Une seule source de faits (§1.3) : les placeholders n''atteignent jamais l''export.', null, 1),
  ('pre_p1', 'preset', 'P1 Simple Real Estate', 'verrouillé', 'Usage : UGC présentateur, darija, 28–32 s · 30 fps
Musique : M4, M5 · Edit : E1
Texte : une ligne de 2–4 mots au niveau poitrine, blanc Alexandria Bold ~94–100 px, ombre noire 50–65 %, décalage 5 à −45°, sans contour. Ligne d''accent orange #FF8A36 ou #FF6800. Arabe Tajawal ExtraBold ; français et marque Segoe UI Black Italic (fichier sous licence requis) ; titre simpfxo avec reflet.
Entrée : ghost reveal 0,5 s ou fondu 0,3 s ; pas d''animation de sortie. SFX gear + click aux entrées. Fin sur l''ident de marque, 5–6 s.', null, 2),
  ('pre_p2', 'preset', 'P2 Real Estate', 'verrouillé', 'Usage : visite guidée par un agent, 34–70 s · 30 fps
Musique : M5, M6 · Edit : E3
Texte : hook stacks Montserrat Black / ExtraBold, gros mots 145–170 px, connecteurs 95–105 px, interligne serré, blanc + un accent avec glow 15–20 px. Variante deux niveaux : Poppins Bold + Poppins Light, mot-clé Poppins ExtraBold 135–140 px. Sous-titres mot par mot Montserrat Medium ou Poppins Regular 56–60 px. Titres de chapitre derrière le présentateur.', null, 3),
  ('pre_p3', 'preset', 'P3 Brand Film', 'brouillon', 'Usage : identité, 45–90 s · 24 fps
Musique : M1, M3, M4 · Edit : E0
Texte : rare, quelques mots à la fois, beaucoup d''espace vide, pas de piste de sous-titres.
Voix : grave et chaude, 35–50 ans, sans hâte.', null, 4),
  ('pre_p4', 'preset', 'P4 Walkthrough', 'brouillon', 'Usage : visite du bien, 30–60 s · 24 fps
Musique : M2, M4 · Edit : E0–E1
Texte : cartes de pièce uniquement — nom, surface, orientation, depuis le registre des faits.
Ordre : ouverture, puis parcours de l''acheteur — extérieur, séjour, cuisine, suite parentale, terrasse ou vue ; fin sur la vue et l''action.
Voix : calme et proche, ou aucune.', null, 5),
  ('pre_p5', 'preset', 'P5 Sales', 'brouillon', 'Usage : offre, 20–35 s · 30 fps
Musique : M6, M5 · Edit : E2–E3
Texte : les chiffres du registre sont le héros ; CTA tenu longtemps.
Structure voix 30 s : 0–3 ouverture · 3–8 objection ou désir · 8–20 trois preuves max, bénéfice d''abord · 20–26 confiance (promoteur, avancement, livraison, paiement) · 26–30 une action.
Voix : chaude, fiable, énergique sans crier.', null, 6),
  ('pre_p6', 'preset', 'P6 Prestige', 'brouillon', 'Usage : villa, luxe, 30–60 s · 24 fps
Musique : M3, M2, M4 · Edit : E0
Texte : minimal, graisses légères, grand espacement, grandes marges. L''image peut porter l''ouverture seule.
Voix : basse et lente, très rare, ou aucune.', null, 7),
  ('pre_p7', 'preset', 'P7 Branding résidence', 'proposé — à valider', 'Usage : branding et présentation d''une résidence, 22–30 s · 9:16 · 30 fps
Voix : aucune, musique seule — la structure suit les sections de la musique (§10.2 voiceless).
Edit : E1–E2, plans de 2–3 s, un light leak au changement de lieu.
Image : une action humaine simple par pièce ; extérieur ou aérien vers la fin.
Texte : logo en filigrane en haut au centre ; outro sur fond blanc, logo qui se construit + nom + téléphone.
Polices : à proposer au storyboard (preset brouillon → pas de mode Auto).', null, 8),
  ('look_01', 'look', 'LOOK-01 · Moroccan chiaroscuro', null, 'Pour : villas de luxe, prestige, brand films
Lumière : un seul soleil dur par une fenêtre du plan, rasant 25–45° ; rayons seulement si la fenêtre est dans le cadre ; fill minimal ; pratiques chaudes et faibles
Exposition : low-key, hautes lumières tenues
Couleur : soleil 4 500–5 200 K contre ombre froide ; verts éteints, noyer, crème, marbre blanc, laiton vieilli
Objectif : 35 mm pour les pièces ; 50–85 mm f/2–4 pour détails et portraits
Caméra : 0,9–1,2 m détails, 1,4–1,6 m pièces ; de face, souvent à travers un cadre de porte
Grade : contraste profond, grain fin, léger vignettage
Casting : marocain, 35–50 ans, élégant
Jamais : un deuxième soleil · verts saturés', null, 9),
  ('look_02', 'look', 'LOOK-02 · Bright natural', null, 'Pour : appartements neufs, familles, sales, walkthroughs
Lumière : lumière du jour douce par les fenêtres du plan, directionnelle avec fill doux, pas de rayons durs
Exposition : high-key, fenêtres tenues pour garder le détail extérieur
Couleur : neutre à légèrement chaud, 5 500–6 000 K ; matériaux fidèles à la spec
Objectif : 24–35 mm, grande profondeur, verticales droites
Caméra : 1,5 m ; perspective à un ou deux points
Grade : propre, contraste modéré, sans grain
Habillage : contemporain minimal, selon la spec du projet
Jamais : rayons durs · coins sombres · grain', null, 10),
  ('look_03', 'look', 'LOOK-03 · Client match', null, 'Pour : projets avec rendus ou références du client
Tous les champs sont extraits des images du client et approuvés au storyboard.
Jamais : ce que les images du client contredisent.
Dans tous les looks, jamais : look HDR · grade teal-orange · surfaces CGI brillantes · lens flares · logos de marque visibles sur les accessoires · sourires de banque d''images face caméra · saleté ou usure sur du neuf.', null, 11),
  ('pr_int', 'prompt', 'Still intérieur §8.2', null, 'ANCHOR     Authentic live-action cinematic architectural film still.
ROOM       {plan.room} of a {plan.type}, {plan.level}.
LIGHT      {look.light}, entering through {plan.window}.
SPACE      {plan.openings} · {plan.fixed_elements} · {plan.height_class}
MATERIALS  {plan.materials} or the project specification
DRESSING   project specification first, then {look.dressing}
CAMERA     {look.camera} · {look.lens} · position from the camera plan
GRADE      {look.grade}
FORMAT     {settings.aspect}
NEGATIVE   universal never-list · {look.never} · warped lines · extra openings · text · logos', null, 12),
  ('pr_ppl', 'prompt', 'Still personnes §8.2', null, 'ANCHOR     Authentic ultra-photorealistic live-action cinematic film still.
SUBJECT    identity block (§8.5), verbatim — one natural action already under way
SETTING    {plan.room} or exterior
LIGHT      {look.light}; catchlight from that source
CAMERA     {look.lens} for portraits · shot size per storyboard
SKIN       natural texture, subsurface warmth, no retouching
FORMAT     {settings.aspect}
NEGATIVE   plastic skin · extra fingers · dead eyes · looking into the lens · logos', null, 13),
  ('pr_ext', 'prompt', 'Still extérieur §8.2', null, 'ANCHOR     Authentic live-action cinematic architectural film still.
BUILDING   {plan.storeys} · {plan.footprint} · balconies and setbacks from the façade sheet
MATERIALS  {plan.facade_materials} — locked (rule 06)
LIGHT      {look.light} on the façade
CAMERA     1.6 m · 24–35 mm · verticals vertical
FORMAT     {settings.aspect}
NEGATIVE   converging verticals · invented storeys · wrong façade colour · readable plates', null, 14),
  ('pr_shot', 'prompt', 'Plan vidéo §8.6 + recettes §8.4', null, '[SHOT n/N]  {settings.aspect} · durée du timing · start = still approuvé, ou dernière image du clip précédent si chaîné
SUBJECT     identity block, verbatim
MOTION      une recette (§8.4) dans la grammaire §8.3 · tier T1 / T2 / T3
CONTINUITY  depuis la continuity bible (§8.7)
NEGATIVE    morphing architecture · new objects · warped hands · plastic skin · wardrobe change · flicker
RECETTES
Living light (T1) — The camera stays still. The existing sunlight stays where it is; dust drifts in the beam; the shadow of the existing leaves barely moves.
Static pan (T1) — The camera remains in place and pans slowly from the existing [A] to the existing [B].
Doorway push-in (T1) — The camera slowly pushes through the existing door frame toward the existing [bed / sofa], composition centred.
Micro-action (T1) — The [person], already [doing X], naturally [continues X]; the camera stays still.
Through geometry (T2) — The [person] walks down the existing [stairs]; the camera holds its position.
Follow (T2) — The camera slowly tracks beside the [person] walking along the existing [corridor].
T3 : découpé en plans ou motion control — jamais un seul prompt.', null, 15),
  ('pr_id', 'prompt', 'Identity block §8.5', null, 'SUBJECT   age band, build, face shape, skin tone, hair, facial hair, features — no names
WARDROBE  each garment: type, colour, fabric, fit, state; accessories and where they sit
PRODUCT   geometry, finish, material, label placement, scale against the hand
ANCHOR    approved still or casting sheet that governs the face', null, 16),
  ('s01', 'ref', 'S01 — Branding résidence mixte', '→ P7', 'Réf. R.B AI 6 · 9:16 · 28–30 s · ~10 plans de 2,5–3 s. Logo en filigrane haut centre. Façade large (push-in) → façade 3/4 + entrée, famille qui entre → salon moderne → salon marocain → repas en famille → chambre (femme à la fenêtre) → façade d''angle, voiture → galerie commerciale, vitrine, café → light leak → façade → outro blanc : logo qui se construit + nom + téléphone. Une famille vivante dans chaque pièce. Musique, pas de voix off.', null, 17),
  ('s02', 'ref', 'S02 — Branding commerces', '→ P7', 'Réf. R.B AI 2 · 9:16 · ~22 s. 0–8 s : même cadrage de vitrine, le commerce change toutes les 1–1,5 s (effet catalogue) → light leak → galerie avec palmier et clients → aérienne de l''immeuble → homme seul dans un local vide (« votre commerce ici ») → outro logo. Cadrage des vitrines strictement identique.', null, 18),
  ('s03', 'ref', 'S03 — Une journée dans l''appartement', '→ P7', 'Réf. R.B AI 5 · 9:16 · ~25 s · plans 2–3 s. Matin → soir : rideau qui s''ouvre → caméra à travers le voilage vers le balcon → couple qui cuisine → repas → enfants → salon marocain → thé sur le balcon → aérienne → façade → outro logo. Une action humaine par pièce, au moins une transition « à travers ».', null, 19),
  ('s04', 'ref', 'S04 — Teaser résidence premium', '→ P7 · à améliorer', 'Réf. VH · 14,5 s · 4 plans : bon look premium mais il manque hook, rythme, intérieur, détails matière, histoire, texte, outro. Version améliorée 20–24 s, 9–11 plans : hook macro matière + speed ramp → enseigne → crane up façade → drone vers balcon → personnage → 3 intérieurs dorés → détail matière → plan large final → outro logo + CTA.', null, 20),
  ('s05', 'ref', 'S05 — Film branding narratif villa', '→ P3 / LOOK-01', 'Réf. Palm Beach Marrakech · 16:9 · ~84 s · ~28 plans de ~3 s · voix off française, sous-titres jaunes. Un personnage rentre chez lui, visite pièce par pièce (1 plan large + 1 détail par pièce), lumière dorée, nom du projet seulement à la fin.', null, 21),
  ('s06', 'ref', 'S06 — Walkthrough appartement + fiches techniques', '→ P4 · à améliorer', 'Réf. Haouzia · 16:9 · 92 s. À garder : cartes techniques (arabe + dimensions + mini-plan surligné), ordre façade → entrée → pièces. Manque : mouvement, variété, hook, lumière chaude, sound design, outro ; trop long. Cible 45–60 s, un seul trajet caméra continu, pas de fondu au noir.', null, 22),
  ('ou_ffmpeg', 'outil', 'FFmpeg', 'adopté', 'Montage, loudnorm EBU R128 −14 LUFS / −1 dBTP, ffprobe (§18).', 'https://ffmpeg.org', 23),
  ('ou_blender', 'outil', 'Blender headless (build.py)', 'adopté', 'Plan → géométrie aux cotes, caméras, rendus, trajet caméra (§16.2). bpy 5.3.1, Cycles CPU.', null, 24),
  ('ou_scenedetect', 'outil', 'PySceneDetect', 'adopté', 'Analyse des références, rythme des montages.', 'https://github.com/Breakthrough/PySceneDetect', 25),
  ('ou_hyperframes', 'outil', 'HyperFrames / Remotion', 'adopté / réserve', 'Motion type (cartes, hook stacks). Remotion : vérifier la licence avant usage commercial.', null, 26),
  ('ou_kinocut', 'outil', 'Kinocut (ex mcp-video)', 'à tester', 'Outils FFmpeg typés + quality gates (Apache-2.0).', 'https://github.com/kyanitelabs/mcp-video', 27),
  ('ou_whisperx', 'outil', 'WhisperX', 'à tester', 'Alignement forcé mot à mot du script sur la voix (sous-titres). Vérifier l''arabe/darija.', 'https://github.com/m-bain/whisperX', 28),
  ('ou_darija', 'outil', 'Whisper Darija (MaghrebVoice)', 'à tester', 'Transcription des notes vocales darija. Comparer avec ElevenLabs.', 'https://huggingface.co/Ayoub-Laachir/MaghrebVoice', 29),
  ('ou_da3', 'outil', 'Depth Anything 3', 'à tester', 'Profondeur depuis une image : vérifier que l''image réaliste n''a pas bougé les murs.', 'https://github.com/ByteDance-Seed/Depth-Anything-3', 30),
  ('ou_floorplan', 'outil', 'Plan image → murs (CubiCasa5k / FloorplanToBlender3d)', 'à tester', 'Brouillon automatique des murs ; la lecture §9 reste la règle.', 'https://github.com/grebtsew/FloorplanToBlender3d', 31),
  ('ou_spark', 'outil', 'Spark (Gaussian splats, three.js)', 'à tester', 'Option pour le site résidence 3D (MIT).', 'https://github.com/sparkjsdev/spark', 32),
  ('ou_rife', 'outil', 'Practical-RIFE / Real-ESRGAN', 'en réserve', 'Interpolation / upscale, seulement pour une raison (GPU conseillé).', 'https://github.com/hzwer/Practical-RIFE', 33),
  ('ou_comfy', 'outil', 'ComfyUI + MCP', 'écarté', 'GPU permanent nécessaire ; Higgsfield/Magnific couvrent le besoin.', 'https://github.com/Comfy-Org/comfy-mcp', 34)
on conflict (id) do nothing;

-- Seuls les emails de la table staff peuvent avoir un compte.
-- Double sécurité : même si les inscriptions restent ouvertes côté Auth, la base refuse tout autre email.
create or replace function public.guard_staff_signup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.staff s where s.email = lower(new.email)) then
    raise exception 'Studio OS : email non autorisé';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_staff_signup on auth.users;
create trigger guard_staff_signup
  before insert on auth.users
  for each row execute function public.guard_staff_signup();

-- Droits explicites (les nouveaux projets Supabase n'en donnent plus par défaut).
-- La RLS (is_staff) décide ensuite ligne par ligne. anon n'a rien : le portail client passe par le serveur.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant usage on schema public to authenticated;
grant select, insert, update, delete on
  public.clients, public.projects, public.refs, public.shots, public.jobs, public.job_logs,
  public.spend, public.library, public.journal, public.client_reviews, public.review_events, public.settings
to authenticated;
grant select on public.staff to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Phase 1 : le brief se valide explicitement ; le plafond est obligatoire (> 0) à la création côté app.
alter table public.projects add column if not exists brief_ok boolean not null default false;
alter table public.projects add column if not exists brief_ok_at timestamptz;

-- Total dépensé par projet (lecture rapide pour la barre de crédits).
create or replace view public.project_spend with (security_invoker = true) as
  select p.id as project_id, coalesce(sum(s.credits), 0)::numeric(10, 2) as depense
  from public.projects p
  left join public.spend s on s.project_id = p.id
  group by p.id;

grant select on public.project_spend to authenticated;

-- Phase 2 : file d'attente des jobs (reprise automatique) + résultats plan3d.

alter table public.projects
  add column if not exists spec jsonb,            -- modèle de l'appartement (format F3_A), lu du plan ou fourni
  add column if not exists path_report jsonb,     -- verdict du vérificateur de trajet
  add column if not exists path_ok_at timestamptz;

alter table public.jobs
  add column if not exists result jsonb,
  add column if not exists heartbeat_at timestamptz,
  add column if not exists worker text;

-- Un seul job actif par projet et par action.
create unique index if not exists jobs_one_active_idx
  on public.jobs (project_id, action) where statut in ('demandé', 'en cours');

-- Le worker (clé service) prend le prochain job. Un job « en cours » sans signe de vie
-- depuis 15 min est repris (3 tentatives max), sinon il passe en erreur.
create or replace function public.claim_job(p_worker text)
returns setof public.jobs
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.jobs
     set statut = case when tentatives >= 3 then 'erreur' else 'demandé' end,
         raison = case when tentatives >= 3 then 'Worker arrêté 3 fois : abandon.' else 'Reprise automatique.' end,
         finished_at = case when tentatives >= 3 then now() else null end
   where statut = 'en cours'
     and coalesce(heartbeat_at, started_at) < now() - interval '15 minutes';

  return query
  update public.jobs j
     set statut = 'en cours',
         started_at = now(),
         heartbeat_at = now(),
         tentatives = j.tentatives + 1,
         worker = p_worker,
         raison = null
   where j.id = (
     select id from public.jobs
      where statut = 'demandé'
      order by created_at
      for update skip locked
      limit 1
   )
  returning j.*;
end;
$$;

revoke all on function public.claim_job(text) from public, anon, authenticated;
grant execute on function public.claim_job(text) to service_role;

-- Le worker utilise la clé service : il lui faut les droits sur les tables.
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Phase 3 : portail client (CLAUDE.md §8).
-- Le client n'a pas de compte : il présente un token (client_reviews) et ne voit que les images
-- de SON projet déjà validées par Abderafie. Tout passe par ces deux fonctions (security definer).

create or replace function public.portal_view(p_token text)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select jsonb_build_object(
    'review_id', r.id,
    'project', p.nom,
    'client', c.nom,
    'format', p.format,
    'expires_at', r.expires_at,
    'shots', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'n', s.n,
        'scene', s.scene,
        'img_path', s.img_path,
        'valid_client', s.valid_client,
        'decision', (select e.decision from review_events e where e.shot_id = s.id order by e.at desc limit 1),
        'commentaire', (select e.commentaire from review_events e where e.shot_id = s.id order by e.at desc limit 1)
      ) order by s.n)
      from shots s
      where s.project_id = p.id and s.img_path is not null and s.valid_me
    ), '[]'::jsonb)
  )
  from client_reviews r
  join projects p on p.id = r.project_id
  left join clients c on c.id = p.client_id
  where r.token = p_token and r.expires_at > now();
$$;

create or replace function public.portal_decide(p_token text, p_shot uuid, p_decision text, p_comment text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_review client_reviews;
  v_shot shots;
  v_comment text := nullif(left(trim(coalesce(p_comment, '')), 1000), '');
begin
  if p_decision not in ('validé', 'à revoir') then
    raise exception 'décision invalide';
  end if;
  select * into v_review from client_reviews where token = p_token and expires_at > now();
  if not found then
    raise exception 'lien expiré ou invalide';
  end if;
  select * into v_shot from shots
   where id = p_shot and project_id = v_review.project_id and img_path is not null and valid_me;
  if not found then
    raise exception 'image introuvable';
  end if;

  insert into review_events (review_id, shot_id, decision, commentaire)
  values (v_review.id, v_shot.id, p_decision, v_comment);
  update shots set valid_client = (p_decision = 'validé') where id = v_shot.id;

  if p_decision = 'à revoir' then
    insert into journal (type, statut, source, project_id, texte)
    values ('retour client', 'proposé', 'portail client', v_review.project_id,
            'Image ' || v_shot.n || coalesce(' (' || v_shot.scene || ')', '') || ' à revoir'
              || coalesce(' : ' || v_comment, '.'));
  end if;
  return true;
end;
$$;

revoke all on function public.portal_view(text) from public;
revoke all on function public.portal_decide(text, uuid, text, text) from public;
grant execute on function public.portal_view(text) to anon, authenticated, service_role;
grant execute on function public.portal_decide(text, uuid, text, text) to anon, authenticated, service_role;
