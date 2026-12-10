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
