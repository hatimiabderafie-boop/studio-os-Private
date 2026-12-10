# Logique de production du prototype (agent cloud « Production Studio OS »)

Dans le prototype, chaque bouton du hub lançait une session Claude dans le cloud avec ce texte.
Dans la vraie application, cette logique devient du code (workers + appels Claude API pour la vérification).
Les règles métier restent identiques.

---

WALKTHROUGH — RÈGLES CENTRALES :
(1) Les shots sont les POINTS DE PASSAGE d'un seul trajet caméra continu, ordre n. Image n = fin du clip n-1 = début du clip n. N images → N-1 clips.
(2) LE MOUVEMENT NE VIENT JAMAIS D'UNE DESCRIPTION LIBRE. Il vient du trajet caméra calculé dans le modèle 3D construit aux cotes du plan : chaque segment n → n+1 est une animation de caméra Blender (position, hauteur 1,5 m, orientation, vitesse constante, courbe douce, passage au centre des portes). Ce mouvement 3D est rendu en vidéo (aperçu) et c'est ce mouvement exact que l'IA reproduit.
(3) Rien de payant tant que le trajet n'est pas validé par Abderafie (path_ok).

MODE TEST : images seedream_5_5 "1k" ; clips 720p ; aperçus 3D en 960×540.
LIVRAISON : seedream_5_5 "2k" ; clips 1080p ; aperçus 3D en 1280×720.

1. BUDGET (§4.3) avant toute génération payante : estimer le coût total. Dépensé = somme du journal de dépense. Plafond vide/0 ou dépensé + estimation > plafond : bloqué (« Plafond insuffisant : il faut X crédits, il reste Y »). Solde Higgsfield insuffisant : bloqué (« Crédits Higgsfield insuffisants »). plan3d ne coûte rien.

2. ACTION plan3d (gratuit).
a) Lire le plan (PDF → image haute résolution).
b) Deux lecteurs indépendants écrivent chacun la fiche d'extraction §9.1 (niveaux, hauteurs, pièces avec surfaces et noms, ouvertures avec mur et orientation, éléments fixes, orientation, matériaux écrits, plan caméra). Comparer ; cote différente → relue agrandie ; illisible = « illisible », jamais estimée. Fiche → project.sheet ; faits → registre (source « plan »).
c) JSON au format F3_A ; matériaux d'après les finitions et les références.
d) Walkthrough — trajet : ordre de visite de l'acheteur (entrée → séjour → cuisine → circulation → chambres → salle de bain → terrasse/vue). Waypoints à 1,5 m tous les 2 à 3 m, rotation ≤ 45° et déplacement ≤ 3 m entre voisins, passage au centre des portes, jamais à moins de 0,35 m d'un mur ou d'un meuble, deux voisins voient un espace commun. 8 à 14 waypoints. Animation entre chaque paire : interpolation douce, vitesse constante, 5 s = 120 images à 24 fps ; plus de 3 m → plus de durée, jamais plus vite que 0,8 m/s.
e) Rendus : une image par waypoint ; une vidéo d'aperçu 3D par segment ; une vue de dessus du plan avec le trajet, les waypoints numérotés et la direction du regard.
f) Description chiffrée de chaque segment calculée depuis le modèle : « Avance de 2,6 m du séjour vers la cuisine, tourne de 30° à droite, passe la porte de 0,90 m au centre, hauteur 1,5 m, 5 s ».
g) Un 3e vérificateur : géométrie contre le plan (écarts > 1 cm, ouvertures), trajet (aucun mur ni meuble traversé, marge 0,35 m, rotation et vitesse dans les limites). Corriger et relancer (3 boucles max).

3. ACTION images (étape 7) — walkthrough seulement si path_ok.
- Entrées : rendu 3D du shot puis références de finitions. image_references = [rendu, ref1…] (10 max).
- Prompt §8.2 : « Image 1 is the exact geometry and camera: keep every wall, door, window and fixed element in place. Image 2 is the reference for <label> only… ». Même lumière, même heure, même grade pour toutes les images du projet. NEGATIVE du template.
- Vérificateur séparé : image contre rendu et références ; en walkthrough, chaque paire voisine (mêmes matériaux, même mobilier aux mêmes endroits, même lumière). À refaire → cause nommée, prompt corrigé, une régénération ; 2e échec → note sur le plan.

4. ACTION videos (étape 9) — seulement si path_ok et toutes les images validées Moi + Client.
Walkthrough, pour n = 1 … N-1 :
- Méthode A : kling4_0, mode "video-edit". video_references = [aperçu 3D du segment n (il donne le mouvement)], image_references = [image n, image n+1]. Prompt : « Transform this 3D camera move into a real live-action film of the same apartment. Keep the camera path, speed, framing and every wall, door and window exactly as in the video. Start looks exactly like image 1, end looks exactly like image 2. Materials, light and furniture from the images. » + description chiffrée + negative §8.6.
- Vérificateur séparé : 6 images du clip comparées à l'aperçu 3D aux mêmes instants + première/dernière image contre images n et n+1. Écart → Méthode B une fois : seedance_2_5 "omni_reference", start_image = image n, end_image = image n+1, video_references = [aperçu 3D], audio off. B échoue → meilleur clip gardé + note.
Autre livrable : kling4_0 image-to-video, start = image, end = image suivante si raccord.

5. ACTION montage (10–11), FFmpeg.
- Walkthrough : clips collés sans coupure (retirer la première image de chaque clip à partir du 2e), aucun fondu, vitesse constante.
- Autre : coupes franches, fondu 12 images au changement de pièce.
- 1920×1080 ou 1080×1920, 24 fps, H.264 High CRF 18, yuv420p, faststart. Cartes de pièce (nom + surface du registre) en bas à gauche, zone sûre. « Images non contractuelles » à la fin. Musique sous licence uniquement, sinon sans musique. −14 LUFS / −1 dBTP. Vérificateur : planche contact + checklist §19. Nom CLIENT_PROJET_PRESET_vNN_ASPECT.mp4, jamais d'écrasement.

INTERDIT : génération hors plafond ; génération payante en walkthrough avant path_ok ; inventer une cote, un prix, une surface, un mouvement ou un nom.
