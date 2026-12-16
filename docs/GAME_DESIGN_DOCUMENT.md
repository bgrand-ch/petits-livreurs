# GAME DESIGN DOCUMENT — PETITS LIVREURS

**Version :** 1.0  
**Statut :** Document de référence du projet  
**Langue du jeu :** Français  
**Public cible :** Enfants de 3 à 6 ans  
**Plateforme cible :** Ordinateur standard, dans un navigateur récent (Chrome, Edge, Firefox)  
**Format :** Jeu 3D dans un navigateur web, utilisable hors ligne  
**Technologies prévues :** TypeScript, Three.js, Vite, WebGL 2, Gamepad API  
**Perspective :** 3D isométrique / troisième personne, caméra derrière le véhicule  
**Direction artistique :** Univers miniature évoquant un circuit de jouets  

> Les sections 1 à 30 constituent le GDD v1.0 fourni par le porteur du projet. Les décisions prises depuis y sont ajoutées en **notes datées** (encadrés « > ») ; quelques passages ont été réécrits (commandes, voix, plateformes).
> **En cas d'écart, la note l'emporte sur le texte d'origine**, et la note la plus récente sur les précédentes.
> La section 31 et l'annexe A sont des **ajouts** (précisions chiffrées et propositions) clairement signalés comme tels.

---

# 1. Instructions fondamentales pour Claude Code

## 1.1 Ton rôle

Tu interviens en tant que développeur senior spécialisé dans les jeux vidéo 3D, les applications interactives web et les expériences numériques destinées aux jeunes enfants.

Tu dois concevoir et développer un jeu réellement jouable, stable, agréable et adapté à son public.

Tu ne dois pas simplement produire une démonstration technique Three.js. Tu dois construire progressivement un jeu cohérent, avec une boucle de gameplay complète, une interface compréhensible, une manette fonctionnelle, une direction artistique homogène et des mécaniques éducatives adaptées aux enfants.

## 1.2 Autorité de ce document

Ce document constitue la référence principale du projet.

Avant toute modification importante :
- Lire ce document.
- Vérifier les fonctionnalités déjà développées.
- Respecter les décisions et contraintes définies ici.
- Éviter de modifier arbitrairement les mécaniques de jeu.
- Ne pas ajouter de fonctionnalités qui contredisent la philosophie du jeu.
- Ne pas remplacer une mécanique définie par une solution plus complexe sans nécessité.

Si une décision technique doit être prise, privilégier dans cet ordre :
1. Le confort et la sécurité émotionnelle de l'enfant.
2. La simplicité de compréhension.
3. La fluidité et la stabilité du jeu.
4. La facilité de maintenance.
5. La richesse graphique et les effets visuels.

En cas de conflit entre une fonctionnalité spectaculaire et le confort de l'enfant, le confort de l'enfant est prioritaire.

## 1.3 Développement progressif obligatoire

Ne développe pas l'intégralité du jeu en une seule fois.

Procède par étapes courtes et vérifiables.

Pour chaque étape :
1. Comprendre le résultat attendu.
2. Examiner l'architecture existante.
3. Développer uniquement les fonctionnalités nécessaires.
4. Tester les fonctionnalités.
5. Corriger les problèmes.
6. Mettre à jour la documentation.
7. Présenter clairement ce qui fonctionne et ce qui reste à faire.

Ne considère jamais une fonctionnalité comme terminée simplement parce que le code compile.

Une fonctionnalité est terminée lorsqu'elle fonctionne réellement dans le jeu.

## 1.4 Interdictions générales

Ne jamais introduire :
- De chronomètre imposé.
- De compte à rebours.
- De classement.
- De compétition entre les enfants.
- De système de vies.
- De game over.
- De sanction.
- De perte définitive de marchandises.
- De récompenses aléatoires addictives.
- De publicité.
- D'achat intégré.
- De connexion obligatoire.
- De collecte de données personnelles.
- De dépendance à un service distant.
- De difficulté artificielle destinée à frustrer l'enfant.

Le jeu doit rester agréable même si l'enfant joue lentement, fait des erreurs ou décide de ne rien faire pendant un moment.

---

# 2. Vision générale du jeu

## 2.1 Concept

**Petits Livreurs** est un jeu éducatif et ludique dans lequel l'enfant devient un petit livreur.

Il doit préparer des commandes, charger des marchandises dans un véhicule, parcourir un petit circuit et livrer les produits à différents commerçants d'un village miniature.

L'enfant découvre progressivement :
- Les couleurs.
- Les formes.
- Les objets.
- Les aliments.
- Les quantités.
- Le comptage.
- Les directions.
- Les panneaux.
- Les lettres.
- Les chiffres.
- La mémorisation d'une consigne.
- La relation entre une commande et sa livraison.

Le jeu doit donner l'impression de manipuler un véritable petit univers de jouets.

## 2.2 Expérience recherchée

L'enfant doit avoir le sentiment :
- D'être autonome.
- De conduire un véhicule amusant.
- De rendre service aux habitants.
- De découvrir un monde accueillant.
- De réussir des petites missions.
- D'apprendre sans avoir l'impression de travailler.

Le jeu doit être positif, doux, rassurant et accessible.

Il ne doit jamais chercher à impressionner par une accumulation d'effets visuels ou sonores.

## 2.3 Boucle principale

La boucle de gameplay est :

1. Choisir une mission sur une carte.
2. Découvrir une commande.
3. Identifier les produits demandés.
4. Charger les marchandises dans le véhicule.
5. Prendre la route.
6. Observer les panneaux.
7. Choisir le bon chemin lorsque cela est demandé.
8. Arriver à destination.
9. Décharger les marchandises.
10. Recevoir les remerciements du commerçant.
11. Obtenir une petite récompense décorative.
12. Revenir à la carte pour choisir une autre mission.

Cette boucle doit être facile à comprendre et répétable.

---

# 3. Public cible et adaptation à l'âge

Le jeu vise principalement deux enfants âgés approximativement de 3 et 5 ans.

Les modes ne doivent toutefois pas être strictement verrouillés par l'âge.

Un enfant peut être très à l'aise avec la conduite et avoir besoin d'aide pour le comptage, ou inversement.

La difficulté doit donc pouvoir être adaptée indépendamment sur plusieurs dimensions.

## 3.1 Dimensions de difficulté

Prévoir des paramètres configurables :

- Assistance à la conduite.
- Nombre de produits à charger.
- Complexité des commandes.
- Nombre de bifurcations.
- Complexité des panneaux.
- Utilisation des lettres.
- Utilisation des chiffres.
- Niveau d'assistance vocale.
- Quantités demandées.
- Complexité du parcours.

Les modes prédéfinis doivent simplement être des profils de départ.

## 3.2 Mode facile — découverte

Public indicatif : enfant de 3 ans.

Objectif : comprendre la boucle de livraison sans difficulté de conduite.

Caractéristiques :
- Commandes simples.
- Une ou deux marchandises.
- Grandes icônes illustrées.
- Instructions vocales courtes.
- Très peu de choix simultanés.
- Aide visuelle importante.
- Trajet largement automatisé.
- Arrêts assistés.
- Choix de direction facultatifs ou très simples.

Le véhicule doit rester facile à contrôler.

L'enfant ne doit jamais être obligé de maîtriser plusieurs commandes en même temps.

## 3.3 Mode intermédiaire — exploration

Public indicatif : enfant de 5 ans.

Objectif : développer l'autonomie.

Caractéristiques :
- Commandes de plusieurs produits.
- Quantités simples.
- Conduite avec assistance.
- Deux ou trois bifurcations.
- Panneaux illustrés.
- Choix gauche / droite.
- Possibilité de reconnaître des objets et des couleurs.
- Participation active à la conduite.

L'enfant doit pouvoir conduire sans devoir gérer une simulation automobile complexe.

## 3.4 Mode avancé — réflexion

Objectif : introduire progressivement des notions plus abstraites.

Caractéristiques possibles :
- Panneaux comportant des lettres.
- Panneaux comportant des chiffres.
- Quantités plus importantes.
- Petites additions très simples.
- Association entre une lettre et une destination.
- Parcours comportant plusieurs décisions.
- Commandes nécessitant de mémoriser plusieurs éléments.

Ne jamais afficher simultanément trop de nouvelles notions.

Introduire une nouvelle difficulté à la fois.

> **Note (15/12/2026, phase 7b)** : l'âge se règle par le **véhicule**, le niveau par la complexité. Le train, sur rails, est fait pour le plus petit : aucune bifurcation aux niveaux 1 et 2, une seule au niveau 3. La camionnette est pour le plus grand (5-6 ans). L'enfant choisit le niveau à l'écran avant chaque mission.

> **Note (15/12/2026, échelle de niveaux)** : les niveaux forment une **échelle de six marches, une seule nouveauté par marche** (§12.3).
>
> | Marche | Nouveauté | Commande | Panneaux | Chemins (camionnette) |
> |---|---|---|---|---|
> | 1 | aide visible dès le début | 1 ou 2 objets, en images | images | 1 bifurcation, 2 chemins |
> | 2 | plus d'objets | 2 à 4 objets, deux sortes | images | 2 bifurcations |
> | 3 | les points, comme sur un dé | en points | images | 2 bifurcations |
> | 4 | les chiffres | en chiffres, 3 à 5 objets | images | 3 chemins |
> | 5 | les lettres | en chiffres | lettre + petite image | 3 chemins |
> | 6 | la tournée de deux clients (§11.7) | une commande par client | lettre + petite image | 1 choix, puis 1 bifurcation |
>
> - Les marches 1 à 3 sont ouvertes d'office. La suivante apparaît après **deux réussites** sur la dernière marche ouverte, avec le même véhicule. Une marche pas encore ouverte n'est simplement pas montrée : ni cadenas, ni compteur.
> - Le train s'arrête à la marche 3 : il reste simple, pour le plus petit.
> - Réglages : `LEVELS`, `ROUTES` et `VEHICLE_LEVELS` dans `src/config/levels.ts`, `GAMEPLAY.levels.openAfter` dans `src/config/gameplay.ts`. Le calcul est dans `src/game/progression/learning.ts`.

## 3.5 Difficulté progressive

Le jeu doit adapter les aides en fonction de la difficulté choisie, et non punir l'enfant selon ses performances.

Exemples :
- Si l'enfant ne choisit pas de direction, afficher une indication supplémentaire.
- Si l'enfant hésite, répéter calmement la consigne.
- Si l'enfant choisit une mauvaise direction, guider le véhicule vers un parcours de retour.
- Si l'enfant ne parvient pas à charger un objet, montrer visuellement l'objet attendu.

Ne jamais utiliser de message culpabilisant.

---

# 4. Philosophie visuelle : un monde miniature paisible

## 4.1 Direction artistique

L'univers doit évoquer :
- Un circuit de train miniature.
- Un village de jouets en bois.
- Une maquette artisanale.
- Un circuit de petites voitures.
- Un décor de jouets pour enfants.

L'ensemble doit être cohérent et reconnaissable.

Le style recherché est un mélange de :
- Miniature.
- 3D stylisée.
- Formes arrondies.
- Matériaux doux.
- Couleurs pastel.
- Proportions légèrement exagérées.

Éviter le réalisme automobile ou architectural.

> **Note (15/12/2026, phase 7c)** : les modèles 3D viennent de packs libres (Kenney, licence CC0), listés dans [CREDITS.md](CREDITS.md). Le jeu s'adapte aux packs : personnages, marchandises et décor sont choisis parmi ce qu'ils proposent. Les routes varient : goudron, chemin de terre, petits ponts sur un ruisseau, tunnels sous une petite montagne.

## 4.2 Palette de couleurs

Privilégier :
- Vert sauge.
- Vert tendre.
- Bleu ciel.
- Bleu pastel.
- Jaune doux.
- Orange pastel.
- Rose poudré.
- Beige.
- Bois clair.
- Blanc cassé.

Les couleurs importantes doivent rester facilement distinguables.

Les couleurs ne doivent pas être systématiquement très saturées.

## 4.3 Formes

Les objets doivent être :
- Arrondis.
- Simples.
- Lisibles.
- Reconnaissables immédiatement.
- Dépourvus d'arêtes visuellement agressives.

Les véhicules doivent ressembler à des jouets robustes.

Les maisons doivent être facilement identifiables.

Les arbres peuvent avoir des formes rondes et stylisées.

Les panneaux doivent être grands, lisibles et facilement reconnaissables.

## 4.4 Matériaux

Privilégier :
- Bois peint.
- Plastique mat.
- Tissu stylisé.
- Métal peint.
- Surfaces légèrement satinées.

Éviter :
- Les matériaux extrêmement brillants.
- Les reflets complexes.
- Les surfaces métalliques réalistes.
- Les textures trop détaillées.
- Les motifs visuels répétitifs trop contrastés.

---

# 5. Charge cognitive et stimulation visuelle

Cette section est une contrainte majeure du projet.

Le jeu est destiné à de jeunes enfants. La lisibilité, le calme et le confort attentionnel sont prioritaires.

Un environnement vivant ne signifie pas que tout doit bouger.

## 5.1 Règle fondamentale

L'environnement doit rester majoritairement statique.

Les animations d'arrière-plan doivent être peu nombreuses, lentes, discrètes et espacées.

Il faut éviter toute accumulation de mouvements inutiles.

L'enfant doit pouvoir se concentrer sur :
1. Son véhicule.
2. La marchandise ou la commande.
3. Le prochain objectif.
4. Le panneau ou la destination.

## 5.2 Animations d'arrière-plan

Ne pas animer simultanément tous les éléments du décor.

Exemples d'animations acceptables :
- Un nuage qui se déplace très lentement.
- Une girouette qui tourne doucement.
- Une fleur qui oscille légèrement de temps en temps.
- Un animal qui cligne occasionnellement des yeux.
- Une fumée de cheminée très discrète.
- Un petit personnage qui effectue un mouvement occasionnel.

Exemples à éviter :
- Des arbres qui bougent continuellement.
- Des dizaines de personnages qui se déplacent.
- Des objets qui sautillent en permanence.
- Des particules omniprésentes.
- Des papillons qui traversent continuellement l'écran.
- Des lumières qui clignotent.
- Des animations rapides en boucle.
- Des panneaux qui tournent ou rebondissent sans raison.
- Des décorations qui attirent davantage l'attention que le véhicule.

## 5.3 Règles de quantité

En règle générale :
- Une seule animation décorative discrète à proximité du véhicule à un instant donné.
- Les éléments importants de gameplay peuvent avoir une animation spécifique.
- Les animations décoratives doivent être réparties dans le temps.
- Les éléments hors du champ visuel principal doivent rester statiques ou être désactivés.
- Les animations secondaires doivent pouvoir être réduites sur les appareils moins puissants.

Ces limites sont des règles de conception, pas une obligation de remplir chaque scène avec une animation.

> **Exception (décision du porteur du projet, 15/12/2026)** : le monde garde des **micro-animations continues**, qui le rendent vivant et joli sans attirer l'œil. Elles dérogent volontairement au §5.2 (« arbres qui bougent continuellement »), au §5.3 et au §31 (« une seule à la fois ») ainsi qu'à la règle 8 du §27.
> - Arbres et plantes s'inclinent de moins de 2° au vent, sur des périodes de 3,5 à 8 s, jamais en même temps (phases aléatoires).
> - Les cheminées fument doucement : trois bouffées qui montent et fondent en 7 s.
> - Les ailes des moulins tournent très lentement (0,3 rad/s).
> - Les animaux respirent et regardent lentement autour d'eux (quelques degrés, sur 7 à 11 s).
>
> Détail, principes et recommandations : voir le §5.8. Restent interdits : tout mouvement rapide, brusque ou de grande amplitude ; les pattes qui s'agitent ; tout clignotement. Les grandes animations restent occasionnelles et une seule à la fois : un animal qui salue au klaxon, un petit geste d'un personnage. Réglages : `WORLD.life` dans `src/config/world.ts`.
>
> **Surprises de la route** (même date) : au plus une par morceau de route, et seulement de temps en temps. Chacune se joue une seule fois, quand le véhicule approche, en 1 à 3 s, avec un son doux : un petit animal qui surgit d'un buisson et regarde le véhicule, un perroquet qui s'envole de sa souche et monte dans le ciel jusqu'à disparaître (comme un ballon qui s'échappe), un poisson qui saute du ruisseau sous un pont. Réglages : `WORLD.surprises`.
>
> **Plus de surprises** (même date) : chaque animal répond au klaxon avec sa voix (« meuh », « ouaf », « miaou », « groin », « piou »…). Un ballon attaché à une jardinière se détache et s'envole quand on passe. Au pont, des canetons marchent parfois en file au bord du ruisseau (toujours en s'éloignant de la route).
>
> **Tunnels et collines** (même date, retour de test : « c'est pas une colline ça ») : le tunnel passe sous une **petite montagne rocheuse**, à la silhouette irrégulière, plus haute au milieu, qui se termine à chaque bout par une paroi de roche percée de l'entrée cerclée de pierre ; de gros rochers sont posés au sol contre son pied et deux sapins au sommet. De **petites collines** d'herbe, basses, en forme de cloche qui part doucement du sol, apparaissent de temps en temps loin de la route (`WORLD.hills`). L'intérieur du tunnel est en pierre claire, avec une légère lueur : il n'est jamais sombre (16/12/2026).
>
> **Marchandises posées à la main** (même date) : dans la camionnette et le wagon, chaque objet a sa place mais un peu décalé, tourné à sa façon et légèrement penché, comme posé à la main, jamais aligné au cordeau. Le placement reste fixe pendant le trajet.
>
> **Routes, herbe et ciel** (même date, retour de test) : plus de chemin d'herbe à deux traces ; les routes sont goudronnées ou en terre, toujours bien distinctes de l'herbe. L'herbe a de grandes taches douces plus claires ou plus foncées et un grain très fin ; le ciel a une lueur chaude du côté du soleil, une brume claire le long de l'horizon et de légères variations tout autour. Faible contraste, rien ne bouge (`WORLD.meadow`, `WORLD.sky`).
>
> **Ciel bleu et passages de route** (même date, retour de test) : le ciel est un vrai bleu joyeux, bleu clair à l'horizon et plus franc en haut, avec des nuances autour de l'horizon ; il n'est jamais blanc, pour ne pas se confondre avec la neige en hiver. Quand la route passe du goudron à la terre (ou l'inverse), le nouveau revêtement arrive en dégradé doux sur 6 m, et ses bordures commencent une fois le dégradé bien entamé.
>
> **Lisibilité des menus** (même date, retour de test) : tout ce qui se choisit est une **touche en relief** ; la touche sélectionnée se soulève et est cerclée de bleu (« tu es ici »), avec un petit A quand A la prend ; pas de flèche en plus (retour de test : le relief, le bleu et le A suffisent). Ce qui se regarde (commande, rappels, célébration) est **plat et translucide**, sans relief. Au chargement : la commande est la bulle du personnage, cochée objet par objet ; les produits sont des touches posées sur une étagère en bois ; le véhicule est dans sa propre carte, posé sur un bout de route, sous une benne en pointillés qui se remplit (il ne flotte plus dans le décor). Les flèches simples sont réservées aux directions des routes ; une flèche à presser est dessinée comme une touche (§9.1).

> **Chemins non choisis** (même date, retour de test) : après une bifurcation, les chemins non pris restent en place pendant tout le chemin choisi et le début de la route suivante. Ils ne disparaissent plus quand ils sont encore proches et visibles.

> **Berges** (même date, retour de test) : l'eau a toujours une berge de terre tout autour, bouts compris (ruisseau sous le pont, étang du village) : elle ne semble jamais déborder dans l'herbe.
>
> **Nouveaux packs CC0** (même date) : une **quatrième ambiance, l'hiver** (Holiday Kit) : sol et collines enneigés, sapins sous la neige, bonhommes de neige, tas de neige, cadeaux, bancs ; pas de chemin d'herbe en hiver. Le village derrière le menu n'est jamais enneigé (16/12/2026). Le marché et la confiserie ont un étal à toit de toile, le marché une charrette (Fantasy Town Kit). Une **fontaine** marque toujours le point de départ, près du dépôt ; une barque flotte sur l'étang du village (Watercraft). Lanternes, seaux, caisses, poteaux indicateurs et arbres d'automne enrichissent le décor (Fantasy Town, Survival). Le magasin de jouets vend aussi des petites voitures de course, des monster trucks et des voitures anciennes (Toy Car Kit).
>
> **Décor plus varié** (même date) : 15 arbres de plus (et leurs versions d'automne), galets gris, souches, grosse bûche, champignons hauts, caisses ; les champs d'été ont une petite clôture côté route ; les melons et les rochers couleur terre, peu reconnaissables, sont retirés.
>
> **Flaques et station de lavage** (même date) : une flaque fait jaillir quelques gouttes (jamais une pluie de particules). Sur certaines routes de la camionnette, une station de lavage pastel borde la route des deux côtés : ses brosses tournent doucement et des bulles montent autour de la camionnette pendant son passage.

> **Passage à niveau** (même date, demande utilisateur) : sur certaines lignes droites de la camionnette, une voie ferrée croise la route. Quand la camionnette approche, une petite cloche sonne, les barrières rayées rouge et blanc descendent lentement, la camionnette s'arrête d'elle-même avant les rails, un petit train traverse en sifflant, puis les barrières remontent et la camionnette repart. La camionnette attend moins de 10 s ; le spectacle n'arrive qu'une fois par passage à niveau et ne bloque jamais la mission. Jamais pour le train.

> **Spectacles du lavage et du passage à niveau** (15/12/2026, retours de test : « la caméra filme le toit », « la mousse est trop brève, on ne comprend pas », « les barrières disparaissent », « juste de l'herbe à gauche et à droite »). **Règle : toute action est accompagnée d'un bruitage et d'une petite phrase.**
> - **Lavage** (9 s) : la station n'a plus de toit, et rien ne traverse la route : la caméra passe librement et voit toujours la camionnette.
>   - **Station reconnaissable** (16/12/2026, choisie sur images par l'utilisateur) : un sol clair entre deux parois vitrées, un auvent rayé corail et blanc le long de chaque côté, deux brosses à poils sur leur pied et, à l'entrée, un flacon de savon et un poussin sur son éponge. Rien sur les toits. **Règle : poutres, auvents et tuyaux longent toujours la route.**
>   - La camionnette s'arrête au milieu, et la voix dit « Hop, au lavage ! Voilà la mousse. ».
>   - La mousse blanche recouvre la camionnette (son de bulles), puis les brosses viennent frotter ses côtés (« frotte, frotte »).
>   - L'eau bleue rince la mousse (gouttes), puis de petites étincelles brillent (« Tout propre ! Ça brille ! »). La camionnette repart d'elle-même.
> - **Passage à niveau** (moins de 10 s d'attente) :
>   - la cloche sonne, et la voix dit « Un petit train passe. On l'attend ! » ;
>   - les barrières levées se dressent vers le ciel ;
>   - la voie ferrée s'étend sur 45 m de chaque côté, au-delà de l'horizon du petit monde rond. Son couloir reste libre de tout décor et de toute route ;
>   - le train arrive de loin, à une allure calme (environ 5,5 m/s, deux fois plus lent depuis le 16/12/2026 : un enfant doit pouvoir le regarder passer) ;
>   - il siffle deux fois, au loin puis juste avant la route ;
>   - les barrières se lèvent dès qu'il a quitté la route : la camionnette repart pendant qu'il s'éloigne.
> - Pendant l'entraînement, les spectacles gardent leurs sons mais pas leurs phrases, pour ne pas couvrir les consignes.
> - Réglages : `GAMEPLAY.wash` et `GAMEPLAY.crossing` (moments, sons, phrases), `WORLD.features.railway*`.

> **Équilibre du décor** (même date, retour de test) : le décor est aussi fourni à gauche qu'à droite. La route serpente autour de sa direction de départ au lieu de tourner toujours du même côté, et l'animal ami se tient d'un côté ou de l'autre. Les maisons gardent plus d'espace entre elles (on les voit en entier). La bande du ciel à l'horizon a exactement la couleur de la brume, pour que les collines lointaines s'y fondent au lieu de former une tache bleue. Le brouillard commence plus près (`WORLD.fog` : 35 à 75 m) : sur la petite planète, un grand relief lointain remonte vite au-dessus de l'horizon quand on avance ; il sort maintenant d'une brume épaisse au lieu de surgir.
>
> **Bosses rigolotes** (même date) : sur une bosse ou un trou, la camionnette fait un double rebond amorti, s'écrase et s'étire comme dans un dessin animé, et sa marchandise saute un instant, avec un « boing » de ressort. La règle des marchandises qui tombent ne change pas.
>
> Les **confettis** de fin de chargement sont acceptés au titre de la célébration douce (§5.6) : dix confettis pastel, une seule fois, qui tombent lentement en 1,8 s, sans flash ni bruit fort.

## 5.4 Vitesse des animations

Privilégier :
- Des mouvements lents.
- Des accélérations douces.
- Des transitions progressives.
- Des mouvements de faible amplitude.
- Des animations non synchronisées entre les différents éléments.

Éviter :
- Les mouvements brusques.
- Les accélérations soudaines.
- Les oscillations rapides.
- Les mouvements répétitifs trop réguliers.
- Les changements de direction instantanés.

## 5.5 Hiérarchie visuelle

Les éléments doivent être organisés selon trois niveaux :

**Niveau 1 — priorité**
- Véhicule.
- Marchandises.
- Commande actuelle.
- Panneau de direction.
- Destination.

**Niveau 2 — environnement utile**
- Route.
- Rails.
- Bâtiments.
- Commerçants.
- Repères du parcours.

**Niveau 3 — décoration**
- Fleurs.
- Nuages.
- Oiseaux.
- Décorations.
- Animations d'ambiance.

Le niveau 3 ne doit jamais masquer ou concurrencer le niveau 1.

## 5.6 Effets visuels

À éviter :
- Flashs.
- Éclairs.
- Explosions.
- Écrans qui tremblent.
- Secousses importantes de caméra.
- Zooms rapides.
- Changements brutaux de luminosité.
- Effets de récompense envahissants.
- Particules nombreuses.
- Transitions très rapides.

Les effets doivent être doux et informatifs.

## 5.7 Test de validation cognitive

Avant d'ajouter un élément visuel, poser la question :

« Cet élément aide-t-il l'enfant à comprendre le jeu, à agir ou à apprécier l'univers sans détourner inutilement son attention ? »

Si la réponse est non, ne pas l'ajouter.

## 5.8 Donner une âme au monde : micro-animations (ajout du 15/12/2026)

> Ajout décidé par le porteur du projet. Il complète l'exception du §5.3 : le monde doit paraître **vivant et joli** sans jamais voler l'attention au véhicule, à la commande ni aux panneaux (niveau 1 du §5.5).

**Principes**
- **Petit** : quelques degrés ou quelques centimètres, jamais un grand geste.
- **Lent** : période de 2 s au moins, mouvements doux.
- **Désynchronisé** : chaque élément a sa propre phase, rien ne bouge en rythme.
- **Sans pattes ni ailes qui s'agitent** : un animal respire, regarde ou fait un petit saut, il ne court pas.
- **Rare quand c'est grand** : une seule grande animation à la fois près du véhicule (un salut, une surprise, la scène de livraison).
- **Jouée une fois, puis plus rien** : une surprise ou un envol ne se répète pas ; ce qui quitte l'écran est retiré.
- **Jamais au travers** : rien n'apparaît dans un autre objet ou ne le traverse (animal dans un arbre, oiseau dans une maison). Le générateur garde l'espace nécessaire entre éléments différents, et des tests le vérifient.
- **Les animaux montrent leur visage** : un enfant reconnaît un animal à sa tête, pas à son dos. Un animal immobile fait face à la route ou au véhicule ; s'il se déplace (canetons, envol), il finit tourné vers le joueur ou quitte l'écran.
- **Les bâtiments font face au joueur** : l'orientation d'un bâtiment compte plus que celle d'un animal. Maisons, moulins, tour et commerces montrent leur façade (porte, ailes) vers la route ou la caméra, jamais leur dos.
- **Les compositions logiques restent permises** : un animal peut être posé sur ou contre un élément du décor quand c'est naturel et bien intégré. Par exemple un oiseau sur une souche, un petit animal caché derrière un buisson, un chat sur un muret ou un poussin sur une bûche. Une telle composition est conçue et placée comme **un seul élément** (comme les surprises « perroquet sur sa souche » et « animal derrière son buisson ») : les deux objets sont ajustés l'un à l'autre, puis l'ensemble respecte l'espacement avec le reste du décor.

**En place**
| Élément | Micro-animation | Réglage |
|---|---|---|
| Arbres, buissons, fleurs | penchent de moins de 2° au vent, période 3,5 à 8 s | `WORLD.life.sway` |
| Cheminées | trois bouffées de fumée qui montent et fondent en 7 s | `WORLD.life.smoke` |
| Moulins | ailes qui tournent à 0,3 rad/s | `WORLD.life.spin` |
| Animaux, personnages | respirent, regardent autour d'eux ou le véhicule qui passe | `CreatureView` |
| Mascotte du toit | respire, toute petite | `RoofMascot` |
| Nuages | glissent lentement autour du véhicule, juste au-dessus de l'horizon, chacun à sa vitesse | `WORLD.clouds` |
| Eau des ruisseaux et flaques | mini-vagues : bandes claires qui ondulent lentement (période ~7 s) | `WORLD.water` |
| Champs d'été | blé et maïs qui ondulent au vent | `WORLD.summer` |
| Véhicule | double rebond rigolo sur une bosse, la cargaison saute | `BUMP` |

**Décor habité** : deux maisons sur trois ont un chemin de pierres et deux jardinières devant la porte ; chaque commerce a ses accessoires (parasol du glacier, paniers du marché, jardinières du fleuriste…) ; les ponts sont bordés de barrières en planches.

**Moments occasionnels (une fois, à l'approche)**
- Un animal surgit d'un buisson ; un perroquet ou un ballon s'envole vers le ciel ; sous un pont, un poisson saute ou des canetons marchent en file.
- Un animal salue au klaxon (deux petits sauts).
- Au départ, la caméra présente le véhicule ; à l'arrivée, le personnage saute de joie quand tout est posé sur sa table.

**Recommandées pour la suite** (à ajouter une à la fois, en observant les enfants)
- Linge qui flotte doucement sur un fil près d'une maison.
- Girouette sur un toit, qui tourne doucement.
- Fleurs qui s'ouvrent au passage du véhicule.
- Fenêtre où un personnage fait coucou.

**Toujours interdit** : clignotements, flashs, particules nombreuses, tremblements, mouvements rapides ou de grande amplitude, animations en boucle rapide, tout ce qui attire plus l'œil que le véhicule.

**Ajouter une micro-animation**
1. Passer le test du §5.7.
2. Vérifier les principes ci-dessus.
3. Mettre ses réglages dans `src/config/`.
4. Si l'animation sort de sa place (envol, saut), réserver son espace dans le générateur et ajouter un test.

---

# 6. Caméra

## 6.1 Vue principale

La caméra est placée derrière le véhicule, légèrement au-dessus.

Elle doit permettre de voir :
- Le véhicule.
- Une partie de la route devant lui.
- Les bifurcations à venir.
- Les panneaux.
- Les points d'intérêt proches.

La caméra doit rappeler les jeux de conduite accessibles, sans être immersive au point de rendre le parcours difficile à comprendre.

## 6.2 Comportement

La caméra :
- Suit le véhicule.
- Utilise un amortissement doux.
- Anticipe légèrement les virages.
- Ne tourne pas brutalement.
- Ne change pas constamment de cadrage.
- Maintient le véhicule visible.
- Ne doit pas créer de mouvements excessifs.

La caméra ne doit pas être libre dans le MVP.

## 6.3 Confort

Ne jamais :
- Faire tourner la caméra rapidement.
- Faire des rotations de 180 degrés.
- Faire trembler l'écran.
- Faire des zooms soudains.
- Placer la caméra à l'intérieur du véhicule.
- Perdre le véhicule hors du champ visuel.

Les changements de caméra doivent être rares et motivés par le gameplay.

> **Note (15/12/2026, inclinaison dans les virages)** : dans un virage ou un changement de voie, la caméra pivote légèrement du côté où l'on tourne (au plus ~10°, en douceur, sans dépasser 45°/s) : on sent le véhicule tourner et on voit un peu son flanc. Elle continue de regarder la route. Réglages : `CAMERA.lean`.

> **Note (15/12/2026, demande du porteur du projet)** : au départ de chaque mission, l'enfant admire d'abord son véhicule. La caméra est placée en plongée haute sur son côté droit (le dépôt est à gauche) et reste 1,2 s. Elle tourne ensuite doucement jusqu'à sa place derrière le véhicule, en 4 s, sans dépasser 45°/s (environ 37°/s au plus fort) ; c'est une rotation d'environ 100°, jamais 180°. Le véhicule part avec un petit coup de klaxon. Réglages : `CAMERA.intro` dans `src/config/camera.ts`.

---

# 7. Monde et carte

## 7.1 Structure du monde

Le jeu ne doit pas être un immense monde ouvert.

Il doit proposer des petites missions indépendantes, sélectionnées depuis une carte miniature.

Chaque mission représente un petit parcours conçu pour un objectif précis.

Avantages :
- Durée maîtrisée.
- Découverte progressive.
- Navigation simple.
- Réutilisation des éléments.
- Facilité de développement.
- Meilleure maîtrise des performances.

> **Note (15/12/2026, phase 7b)** : le parcours d'une mission n'est plus un tracé fixe vu en entier. C'est une **petite planète** : le sol est dessiné courbé autour du véhicule, l'horizon cache ce qui est loin, et la route est générée morceau par morceau devant le véhicule puis retirée derrière (les morceaux montent et descendent doucement du sol). Chaque partie rejouée donne une nouvelle route. Réglages : `src/config/world.ts`.

## 7.2 Carte principale

La carte représente un petit village vu de dessus ou en perspective miniature.

Elle permet de choisir une destination.

Les lieux doivent être représentés par :
- Des bâtiments reconnaissables.
- Des pictogrammes.
- Des personnages.
- Des chemins ou routes miniatures.

La carte doit être utilisable à la manette.

Les missions disponibles doivent être visibles sans navigation complexe dans des menus.

> **Note (15/12/2026, phase 7b)** : la grille de cartes montrait trop d'informations. Le menu est un carrousel : un seul personnage à la fois avec son commerce et son véhicule, ← → pour passer au suivant, des points pour se repérer. Plus d'étoiles sur le menu (elles restent dans le carnet).

> **Note (15/12/2026, retour de test)** : le carnet ne fait plus partie du carrousel, qui ne montre que les missions. **A** choisit la mission affichée, **B** ouvre le carnet (stickers et couleurs) ; dans le carnet, B revient au menu.

## 7.3 Les six commerces initiaux

### 1. Glacier — Monsieur Ours

Personnage : ours sympathique.

Marchandises :
- Glaces.
- Cornets.
- Bâtonnets glacés.

Couleurs dominantes : bleu pastel et crème.

### 2. Confiserie — Madame Lapine

Personnage : lapin.

Marchandises :
- Bonbons.
- Sucettes.
- Chocolats.

Couleurs dominantes : rose et jaune doux.

### 3. Boulangerie — Monsieur Renard

Personnage : renard.

Marchandises :
- Pains.
- Croissants.
- Brioches.
- Gâteaux.

Couleurs dominantes : beige et orange doux.

### 4. Fleuriste — Madame Souris

Personnage : souris.

Marchandises :
- Fleurs.
- Bouquets.
- Pots de fleurs.

Couleurs dominantes : rose et vert tendre.

### 5. Magasin de jouets — Monsieur Panda

Personnage : panda.

Marchandises :
- Peluches.
- Ballons.
- Petites voitures.
- Cubes.

Couleurs dominantes : rouge doux et bleu.

### 6. Marché — Madame Tortue

Personnage : tortue.

Marchandises :
- Pommes.
- Bananes.
- Poires.
- Carottes.
- Fraises.

Couleurs dominantes : vert et jaune.

Chaque commerce doit posséder une identité visuelle facilement reconnaissable.

> **Note (15/12/2026, phase 7c)** : les personnages et marchandises suivent les packs de modèles, qui n'ont ni souris ni tortue.
> - Glacier : Monsieur Lion (l'ours polaire, trop blanc sur l'interface crème, a été remplacé par un lion joyeux et coloré) ; cornets et bâtonnets (les boules de glace seules, menthe et chocolat, ont été retirées : sans cornet, on ne les reconnaissait pas).
> - Marché : Madame Girafe (le koala du pack avait l'air triste) ; pommes, poires, carottes, fraises.
> - Confiserie : Madame Lapine ; donuts, sucettes, chocolats, cupcakes, cookies, barres chocolatées.
> - Boulangerie : Monsieur Renard ; pains, croissants, brioches, gâteaux, muffins, tartes.
> - Fleuriste : Madame Abeille ; fleurs rouges, jaunes et violettes (la mission fait travailler les couleurs).
> - Magasin de jouets : Monsieur Panda ; petits véhicules (taxi, voiture de police, camion de pompiers, tracteur, voiture de course, monster truck, voiture ancienne).

> **Note (15/12/2026, septième mission)** : une 7e mission s'ajoute aux six commerces (puis une 8e, note suivante). Le carrousel alterne train et camionnette, et commence par le train, pour le plus petit d'abord.
> - Nouveau commerce : **le marchand de fruits de Monsieur Singe** (train). Il vend bananes, oranges, ananas, raisin et cerises ; son panneau montre la banane, avec la lettre B, « B comme banane ».
> - Le marché de Madame Girafe garde pommes, poires, carottes et fraises.
> - Le singe n'est plus un animal du bord de la route : il devient commerçant.
> - Sa décoration du village est un petit verger, et sa couleur de camionnette est l'abricot.
> - Les couleurs gagnées suivent le numéro des missions, pas l'ordre du carrousel : une couleur déjà gagnée ne change jamais.
> - Les accessoires des commerces (parasol, étal, charrette…) se placent le long des côtés de la maison, jamais devant. Le devant reste au présentoir, au comptoir, au commerçant et au quai de la gare : rien ne s'enfonce plus dans rien.
> - Le comptoir où apparaissent les marchandises livrées est une vraie petite table en bois (banc d'étal du pack Fantasy Town), plus une simple boîte.

> **Note (15/12/2026, huit missions)** : une 8e mission rend l'alternance exacte, **4 en train et 4 en camionnette**, une sur deux en commençant par le train : marché (train), glacier, boulangerie (train), confiserie, marchand de fruits (train), fleuriste, marchand de légumes (train), magasin de jouets.
> - Nouveau commerce : **le marchand de légumes de Madame Chenille** (train). Il vend maïs, tomates, citrouilles et champignons (le brocoli du pack, méconnaissable en petit, est retiré) ; son panneau montre le maïs, avec la lettre M, « M comme maïs ».
> - Sa décoration du village est un petit potager (citrouilles, champignons, barrière), et sa couleur de véhicule est la pervenche.

> **Note (15/12/2026, lettres)** : chaque commerce a **une lettre qui suit le mot de l'objet montré sur ses panneaux**, pour que l'enfant entende la lettre au début du mot : « G, comme glace ». L'image des panneaux suit donc ce mot.
>
> | Commerce | Lettre | Mot | Image des panneaux |
> |---|---|---|---|
> | Glacier | G | glace | cornet |
> | Confiserie | S | sucette | sucette |
> | Fleuriste | F | fleur | fleur |
> | Magasin de jouets | T | tracteur | tracteur (avant : camion de pompiers) |
> | Marché | P | pomme | pomme |
> | Boulangerie | C | croissant | croissant (avant : gâteau) |
> | Marchand de fruits | B | banane | banane |
> | Marchand de légumes | M | maïs | maïs |

---

# 8. Véhicules

Deux types de véhicules sont prévus :
- Camionnette.
- Train.

Leur fonctionnement doit être suffisamment différent pour offrir deux expériences complémentaires.

## 8.1 Camionnette

La camionnette est le véhicule principal du MVP.

Caractéristiques :
- Petite camionnette de livraison.
- Formes arrondies.
- Cabine colorée.
- Benne ou espace de chargement visible.
- Roues stylisées.
- Silhouette reconnaissable.
- Animation de roues proportionnelle au déplacement.

La camionnette doit rester visuellement stable et rassurante.

## 8.2 Conduite assistée

La camionnette roule sur une route définie.

La conduite n'est pas une simulation physique réaliste.

Le véhicule suit une trajectoire centrale.

L'enfant peut influencer sa direction, mais le système l'aide à rester sur la route.

Règles :
- Vitesse maximale limitée.
- Accélération progressive.
- Freinage progressif.
- Direction assistée.
- Correction douce de trajectoire.
- Pas de marche arrière.
- Pas de retournement.
- Pas de tonneau.
- Pas de destruction.
- Pas de sortie définitive de route.

Le véhicule ne doit jamais pouvoir se retrouver bloqué dans un état impossible.

> **Précision (décision du porteur du projet, 14.12.2026, après essai à la manette) :** la route est divisée en **5 voies virtuelles** : gauche, milieu-gauche, centre, milieu-droite et droite.
> - Une pression courte fait changer d'une voie, et la camionnette **reste** dans cette voie.
> - Maintenir la direction fait glisser la camionnette d'une voie à l'autre.
> - Au relâchement, la camionnette se pose doucement dans la voie suivante, dans le sens du mouvement ; il ne revient jamais en arrière.
> - Il n'y a **pas de rappel automatique vers le centre** : l'enfant doit sentir qu'il conduit vraiment.
> - Les voies restent dans la route, donc la sortie de route demeure impossible.

> **Note (15/12/2026, demande du porteur du projet)** : chaque mission démarre à une **vitesse standard** adaptée à tous les enfants (3 m/s). Maintenir ↑ l'augmente progressivement jusqu'à un maximum un peu plus élevé (6,2 m/s, jamais tout ou rien) ; maintenir ↓ la réduit progressivement jusqu'au pas (0,8 m/s), pour flâner et regarder le paysage. La vitesse choisie est gardée quelques secondes, puis revient en douceur à la vitesse standard, 4 s après le dernier appui : un changement fait sans le vouloir ne frustre jamais. Le véhicule ne s'arrête jamais de lui-même (seuls les arrêts assistés le font) ; la vitesse réelle suit en douceur, pour sentir l'accélération et le freinage. Réglages : `cruiseSpeed`, `minSpeed`, `maxSpeed`, `throttleRate`, `slowDownRate`, `speedReturnDelay` dans `src/config/driving.ts`.

## 8.3 Sortie de route

Si l'enfant dirige trop fortement la camionnette :
- La camionnette peut se décaler légèrement.
- La marchandise peut bouger doucement.
- Un objet peut tomber temporairement dans une animation non punitive.
- Le système ramène progressivement la camionnette sur le parcours.

Le stock de marchandises doit rester suffisant pour terminer la mission.

Aucune marchandise nécessaire à la mission ne doit être perdue définitivement.

L'enfant doit toujours pouvoir continuer.

> **Note (15/12/2026, phase 7c)** : la camionnette peut rouler sur le bas-côté, plus lentement ; sans action, elle revient seule sur la route après 3 s. Le bas-côté est fermé près des bifurcations et de l'arrivée. Quelques trous, bosses et flaques (camionnette seulement, jamais sur toute la largeur) secouent doucement la camionnette. Une bosse prise vite, ou un moment sur le bas-côté, fait tomber une marchandise : elle attend un peu plus loin sur la route, et l'enfant la ramasse en passant dessus (« Bravo, tu l'as rattrapé ! »). Une chute au plus toutes les 5 s. L'objet atterrit bien devant la camionnette (14 m, jamais à moins de 8 m) pour laisser le temps de le voir et de braquer. S'il est manqué, il réapparaît plus loin sur la route, encore et encore (retour de test : l'enfant garde une chance et se souvient qu'il doit le ramasser). Le ramasser reste facultatif : à l'arrivée, la réserve du commerçant complète tout, la livraison est toujours complète. Dans l'herbe, la camionnette tressaute par petits à-coups irréguliers (un pré bosselé) et la cargaison s'agite de plus en plus juste avant une chute : l'enfant comprend qu'il va perdre une marchandise. Quand elle tombe, on la voit sauter de l'arrière de la camionnette en tournoyant, se poser et disparaître, puis réapparaître plus loin devant, sur la route. Réglages : `GAMEPLAY.cargo` dans `src/config/gameplay.ts`.

## 8.4 Train

Le train suit des rails prédéfinis.

Il est destiné en priorité au mode facile.

Caractéristiques :
- Déplacement sur rails.
- Direction entièrement assistée.
- Accélération progressive.
- Freinage progressif.
- Arrêts en gare.
- Sifflet.
- Wagons transportant les marchandises.

Le train ne doit jamais dérailler.

Si l'enfant dépasse une gare, le train peut effectuer une boucle douce et revenir à la station.

Ne jamais transformer un dépassement en échec.

> **Précision (14.12.2026, Mission 002) :** si l'enfant tient ↑ en entrant en gare, le train passe la gare **une seule fois**. La voix dit « On refait un petit tour ! » et une boucle douce le ramène à la gare. Au passage suivant, l'arrêt est assisté, même si ↑ est toujours tenu : un enfant qui accélère en permanence ne tourne pas sans fin. Le train suit ses rails exactement, sans aucune direction à gérer (mode facile).

---

# 9. Commandes : manette et clavier

## 9.1 Principe

Le jeu doit être intégralement jouable à la manette, **et tout autant au clavier** (décision du porteur du projet, 16/12/2026). Chacun des deux suffit pour tout faire. La souris n'est jamais nécessaire.

> **Les touches affichées sont celles de l'appareil utilisé** (même date) : l'interface et la voix suivent le dernier appareil touché. Les manettes sont regroupées selon ce qui est imprimé sur leurs boutons : lettres Xbox (aussi pour toute manette inconnue), symboles PlayStation, lettres Nintendo. Une touche est toujours dessinée comme une touche, flèches comprises : ronde pour une manette, carrée pour le clavier. Les flèches des routes (bifurcations, panneaux) restent de simples flèches : ce sont des directions, pas des touches.

## 9.2 Détection

Prévoir :
- Détection de manette au démarrage.
- Détection de branchement à chaud.
- Détection de déconnexion.
- Gestion de plusieurs manettes.
- Identification du périphérique actif.
- Gestion des boutons et axes.
- Zone morte des sticks.
- Normalisation des entrées.
- Configuration des commandes.

Le jeu doit afficher une indication simple si aucune manette n'est détectée.

> **Précision (16/12/2026)** : à l'accueil, une petite pastille en bas à droite montre « manette / touches fléchées ». Si la manette utilisée est débranchée, le jeu se met en pause et la même pastille montre une manette avec une croix, jusqu'à ce qu'elle revienne ou que l'enfant continue au clavier. Débrancher une manette qui ne sert pas n'interrompt rien.

## 9.3 Mapping de référence

> **Les flèches pour conduire, A pour agir** (décision du porteur du projet, 16/12/2026) : tout le jeu se joue avec les flèches et A. A est la seule touche d'action : elle valide dans les menus, klaxonne sur la route et livre à l'arrivée. B ne sert qu'à revenir, jamais à freiner. X et Entrée ne servent plus à rien : moins de touches, c'est plus simple.

### Camionnette — mode intermédiaire

| Commande | Action |
|---|---|
| Croix ou stick, gauche/droite | Direction assistée, choix d'une route |
| Croix ou stick, haut | Accélérer ; à un carrefour à trois routes, aller tout droit |
| Croix ou stick, bas | Freiner |
| A | Klaxon ; livrer, une fois arrivé |
| Start / Menu | Pause |

Les commandes doivent être adaptées au contrôleur réellement utilisé.

Si deux commandes produisent la même action, cela doit être volontaire et documenté.

Le jeu ne doit pas exiger que l'enfant utilise plusieurs boutons simultanément.

### Train — mode facile

| Commande | Action |
|---|---|
| Croix ou stick, haut | Accélérer |
| Croix ou stick, bas | Freiner |
| A | Sifflet ; livrer, une fois arrivé |
| Start / Menu | Pause |

Le train suit automatiquement les rails.

### Menus

| Commande | Action |
|---|---|
| Croix directionnelle | Déplacer la sélection |
| A | Valider |
| B | Retour |
| Y | Crédits (accueil), musique (pause) |
| Start | Pause / reprise |

### Clavier

Seulement de grandes touches qu'un enfant distingue sans lire. C et P s'adressent aux parents et sont à la même place sur tous les claviers (QWERTZ, AZERTY, QWERTY).

| Touche | Équivalent manette | Action |
|---|---|---|
| Flèches gauche et droite | Croix | Diriger, choisir |
| Flèches haut et bas | Croix | Accélérer, freiner ; changer d'onglet |
| Barre d'espace | A | Valider, klaxonner, livrer |
| Retour arrière | B | Retour |
| C | Y | Crédits (accueil), musique (pause) |
| P ou Échap | Start | Pause |

### Manettes Nintendo

A est à droite et B en bas : le jeu suit la lettre imprimée, pas la position. « Appuie sur A » reste donc toujours vrai.

## 9.4 Assistance aux commandes

Prévoir :
- Tolérance aux appuis longs.
- Répétition contrôlée des actions.
- Pas de double validation accidentelle.
- Feedback visuel de l'action.
- Feedback sonore discret.
- Possibilité de remapper les boutons.

Ne pas demander une précision extrême dans les manipulations.

---

# 10. Système de marchandises et de commandes

## 10.1 Principe

Chaque mission commence par une commande.

La commande indique les produits à transporter.

Les produits doivent être représentés par de grandes icônes et, lorsque c'est utile, par leur modèle 3D.

## 10.2 Exemple

Commande :

- 2 glaces à la fraise.
- 1 glace au chocolat.

Pour un enfant débutant, les quantités peuvent être remplacées par des représentations visuelles simples.

Pour un enfant plus avancé, afficher les chiffres.

> **Note (15/12/2026, demande du porteur du projet : de l'aléatoire)** : la commande n'est plus fixe. À chaque partie, elle est tirée parmi les marchandises du commerce, dans les limites du niveau (`LEVELS`) : 1 ou 2 objets d'une seule sorte au niveau 1 ; 2 à 4 objets de deux sortes aux niveaux 2 et 3 ; 3 à 5 objets de deux sortes aux niveaux 4 et 5 ; en tournée (niveau 6), 1 à 3 objets d'une ou deux sortes par client.
> - **Variété** (même date, retour de test : trop de marchandises identiques) : au plus 2 objets de la même sorte (3 aux niveaux 4 et 5, pour que les chiffres dépassent 2), et quand on rejoue, la nouvelle commande prend d'abord les produits du commerce qui n'étaient pas dans la précédente (`LEVELS.maxSame`, `drawOrder`).
> - L'étagère est tirée aussi : la commande, d'autres produits du commerce et au moins un intrus d'un autre commerce, mélangés (4 cases).
> - La phrase est construite en français correct, après la salutation du personnage : « Bonjour petit livreur ! Il me faut deux glaces et un bâtonnet glacé, s'il te plaît. »
> - Tout est tiré de la graine de la partie (mission, niveau, numéro de partie) : une partie est reproductible, chaque nouvelle partie est différente.
> - L'ambiance du monde est tirée de la même façon : été, printemps, automne ou hiver, ce qui change les arbres et les petites choses le long de la route (`AMBIANCES`).
> - **Été** : arbres verts, fleurs, et de temps en temps une petite parcelle plus loin de la route (champ de blé ou de maïs qui ondule, massif de fleurs, tente de camping), avec des nénuphars sur les ruisseaux (`WORLD.summer`).
> - Les marchandises viennent davantage du Food Kit : bâtonnet au chocolat, cupcake, cookie, barre chocolatée, muffin, tarte, raisin, cerises, orange, ananas.

## 10.3 Chargement

Le chargement s'effectue dans une zone dédiée.

L'enfant doit sélectionner les marchandises demandées.

Le système doit :
- Montrer les produits disponibles.
- Mettre en évidence les produits attendus.
- Confirmer chaque chargement.
- Afficher le nombre d'objets chargés.
- Donner une indication claire lorsque la commande est complète.

Les produits non demandés peuvent être refusés avec un retour positif.

Exemple :

« Aujourd'hui, nous avons besoin de glaces ! »

Ne jamais dire :
- « Tu t'es trompé ! »
- « Mauvaise réponse ! »
- « Tu as perdu ! »

## 10.4 Protection contre les erreurs

Si l'enfant charge un mauvais produit :
- Le produit revient simplement à sa place.
- Une indication visuelle apparaît.
- Une courte phrase peut rappeler la commande.

Si l'enfant perd un objet pendant le trajet :
- Le stock de réserve permet de continuer.
- Le système peut replacer automatiquement l'objet.
- La livraison reste réalisable.

## 10.5 Gestion du stock

Les marchandises doivent être gérées par un inventaire logique indépendant du rendu 3D.

La quantité disponible doit être suffisante pour terminer la mission, même en cas d'erreurs répétées.

Ne jamais dépendre uniquement de l'existence d'un objet 3D pour déterminer si une livraison est possible.

---

# 11. Navigation et panneaux

## 11.1 Principe

Les parcours comportent des bifurcations.

À certains endroits, l'enfant doit choisir la bonne direction.

Les panneaux indiquent les destinations.

## 11.2 Mode facile

Les panneaux utilisent des images.

Exemple :
- Image d'une glace.
- Image d'un gâteau.
- Image d'un bouquet.

L'enfant reconnaît la destination.

## 11.3 Mode intermédiaire

Les panneaux peuvent combiner :
- Image.
- Couleur.
- Flèche.
- Nom du commerce, si l'enfant sait lire.

## 11.4 Mode avancé

Les panneaux peuvent introduire :
- Lettres.
- Chiffres.
- Symboles.
- Associations simples.

Exemple :
- Destination A.
- Destination B.
- Destination C.

> **Note (15/12/2026, lettres dans un ordre fixe)** : les lettres ne viennent jamais au hasard.
> - Ordre d'apprentissage : **G, S, F, T, P, C, B, M**. Les commerces de la camionnette (G, S, F, T) passent d'abord, car les lettres sont une marche de la camionnette. Les premières lettres sont faciles à distinguer à l'œil et à l'oreille ; le C vient tard, car il ressemble au G.
> - **Deux lettres au départ**, puis une nouvelle toutes les **trois réussites** avec les lettres déjà connues. Un panneau dont la lettre n'est pas encore connue garde sa simple image.
> - La lettre est toujours accompagnée de son image. L'image **rétrécit** quand la lettre a été suivie trois fois : l'enfant s'appuie de plus en plus sur la lettre.
> - À la bifurcation, la voix dit la lettre et le mot : « Cherche la lettre G. G, comme glace ! ».
> - Le carnet gagne un onglet **« mes lettres »** : les lettres déjà suivies jusqu'au commerce, en grand avec leur image. Quand on en choisit une, la voix la dit.
> - Réglages : `GAMEPLAY.letters` ; ordre et calcul dans `src/game/progression/learning.ts`.

## 11.5 Bifurcations

Une bifurcation doit être annoncée suffisamment tôt.

Le panneau doit être visible longtemps avant le point de décision.

L'enfant doit disposer de suffisamment de temps pour comprendre et choisir.

La décision ne doit jamais être imposée dans une fenêtre très courte.

> **Note (15/12/2026, phase 7b)** : une bifurcation a deux ou trois chemins (gauche, tout droit, droite), annoncés par un panneau à tableaux au bord de la route et par des cartes à l'écran. ← et → choisissent les côtés, ↑ le chemin tout droit.

> **Règle des poteaux** (retour de test) : chaque tableau et chaque enseigne repose sur **son propre poteau, centré sous lui**. Aucun tableau ne semble flotter, même au milieu d'un panneau à trois tableaux.

## 11.6 Mauvaise direction

Si l'enfant prend la mauvaise direction :
- Le véhicule poursuit son déplacement.
- Le parcours reste sûr.
- Un chemin de retour est prévu.
- Le système peut guider le véhicule vers une boucle de récupération.
- Une indication douce rappelle la destination.

Ne jamais provoquer un cul-de-sac punitif.

Ne jamais demander de marche arrière.

Ne jamais rendre la mission impossible.

> **Note (15/12/2026, phase 7b)** : il n'y a plus de boucle de récupération visible. Un mauvais chemin mène à un court détour (avec un animal à saluer), puis à une **nouvelle** bifurcation qui montre le même panneau. Après trois erreurs de suite au même endroit, le détour mène plus loin : la destination arrive toujours.

## 11.7 Tournée de deux clients (ajout du 15/12/2026)

À la marche 6, en camionnette seulement, deux commerçants passent commande ensemble (glacier et confiserie, fleuriste et magasin de jouets : `tourWith` dans les données de mission).

- L'écran de commande montre **une carte par client**. Au chargement, chaque commande a sa moitié de benne.
- La première bifurcation montre les deux commerces : **l'enfant choisit qui livrer en premier**. Les deux chemins sont bons ; ce n'est pas une épreuve.
- Chez le premier client, seule sa part sort de la benne, avec le comptage. La camionnette repart ensuite d'elle-même vers le second client, sur une route qui longe la boutique.
- Vers le second client, la bifurcation est ordinaire : un mauvais chemin mène au même court détour qu'ailleurs.
- La mission reste toujours terminable ; le fuzz des tests unitaires le vérifie.

---

# 12. Système éducatif

## 12.1 Principes

L'apprentissage doit être intégré au jeu.

Il ne faut pas transformer chaque mission en exercice scolaire.

Les apprentissages doivent être courts, concrets et liés à une action.

## 12.2 Notions à développer

- Reconnaissance des couleurs.
- Reconnaissance des formes.
- Reconnaissance des objets.
- Association d'images.
- Comptage.
- Quantités.
- Comparaison simple.
- Directions.
- Orientation.
- Mémorisation.
- Lettres.
- Chiffres.
- Catégorisation.

> **Note (15/12/2026, tri)** : un objet d'un autre commerce posé sur l'étagère n'est pas une « erreur ». Quand l'enfant le choisit, il revient doucement, et la voix dit où il va : « Ça, c'est pour Monsieur Lion, au glacier ! ». C'est un petit exercice de catégorisation.

## 12.3 Une notion nouvelle à la fois

Ne pas demander à l'enfant de découvrir simultanément :
- Un nouveau type de véhicule.
- Un nouveau système de commande.
- De nouvelles marchandises.
- Des chiffres.
- Des lettres.
- Une nouvelle règle de navigation.

Introduire les difficultés progressivement.

## 12.4 Retour pédagogique

Le feedback doit être :
- Immédiat.
- Positif.
- Simple.
- Concret.
- Compréhensible.

Exemples :
- « Bravo, tu as trouvé les deux glaces ! »
- « Il nous faut encore une pomme. »
- « Regarde, la boulangerie est à gauche. »
- « Nous avons livré tous les jouets ! »

Ne pas multiplier les félicitations automatiques.

Les encouragements doivent rester naturels et proportionnés.

---

# 13. Personnages

Chaque commerce possède un personnage animalier.

Les personnages doivent être :
- Sympathiques.
- Rassurants.
- Expressifs.
- Facilement reconnaissables.
- Visuellement simples.

Ils peuvent effectuer quelques animations lentes :
- Cligner des yeux.
- Faire un petit signe de la main.
- Bouger légèrement la tête.
- Réagir à la livraison.

Ils ne doivent pas gesticuler constamment.

## 13.1 Réaction à la livraison

À l'arrivée :
1. Le personnage regarde la camionnette.
2. Il effectue un petit geste d'accueil.
3. L'enfant livre les produits.
4. Le personnage remercie l'enfant.
5. Une animation simple confirme la réussite.

La séquence doit rester courte et ne pas bloquer inutilement le joueur.

> **Note (15/12/2026, retour de test, remplace la « livraison vivante »)** : le personnage ne mange plus, ne range plus et ne joue plus avec ce qu'il reçoit. Quand tout est posé sur la table devant son commerce, il **saute de joie**. La carte de l'étoile n'apparaît qu'ensuite, puis les choix (rejouer, village). Durée : `GAMEPLAY.keeperJoy`.
>
> **Carrefour de l'entraînement** (même date, retour de test) : l'étape montre deux mini panneaux minimalistes qui rappellent ceux du bord de route : un rectangle crème plutôt plat au cadre de bois brun, posé sur un petit poteau brun, chacun avec la flèche qui le choisit (← ou →, plus de flèche du milieu). L'encadré ne dépasse pas la hauteur des autres consignes. 
>
> **Règle générale de l'entraînement** (même date, demande) : après chaque réussite, la coche verte reste affichée jusqu'à ce que le prochain objectif sur la route soit à moins de 25 m (`GAMEPLAY.training.goalApproach`) ; alors seulement la consigne suivante apparaît. Au plus `longestBravo` secondes d'attente : rien ne bloque.
> - **Klaxon (A)** : l'objectif est un animal du décor devant. L'appui compte quand l'animal est assez près pour sauter (14 m, en mission aussi : environ 8 s pour appuyer à vitesse normale, 4 s à pleine vitesse) ; s'il n'y a aucun animal en vue, l'appui compte aussi.
> - **Carrefour** : l'objectif est le carrefour (le choix commence 9 m avant).
> - **Colis** : il est posé loin devant (40 m, autant que la route le permet) dès la réussite précédente ; la consigne apparaît quand on s'en approche.
> - Les étapes de boutons sans objectif sur la route (accélérer, ralentir, tourner) gardent le court délai habituel. Pas une copie : juste assez proche pour que l'enfant fasse le lien. Les flèches seules ressemblaient à l'étape « tourner » juste avant. En mission, les cartes du carrefour (flèche et image du panneau) ne changent pas.
>
> **Fin de l'entraînement** (même date, retour de test : « trop hardcore ») : la même carte de fin qu'une mission (le cône et une grande étoile qui apparaît en grossissant). La touche de retour (B) et la maison apparaissent après la même courte fête (2,5 s) et ramènent au village ; plus de retour automatique au menu. La maison va partout avec la touche de retour ; A marche aussi sur cette carte, sans être affiché, pour ne jamais bloquer un enfant.
>
> **Guidage audio des menus** (même date, demande : « tout doit être audio guidé ») : ce qui est sélectionné est dit dès que l'enfant s'y arrête 0,4 s (`AUDIO.labelDelay`) : la carte du village (« Monsieur Lion, le glacier », « L'entraînement »), le niveau (« Niveau deux »), l'onglet du carnet puis chaque choix (« Les couleurs », « Bleu », « Madame Girafe », « La vache »), le produit sous le curseur de l'étagère (« Un croissant ») et « Pause ». Un défilement rapide reste silencieux ; chaque nouvelle étiquette coupe la précédente. **Exception assumée à la règle des 3 s entre deux phrases (§31)** : c'est l'enfant qui déclenche ces étiquettes, une à la fois. À l'arrivée devant l'étagère, la commande du personnage parle d'abord ; le produit n'est nommé que quand l'enfant bouge. Les noms vivent dans `lines.ts` et sont dits par la voix du navigateur (§14.2).
>
> **Klaxon** (même date, demande) : trois petits arcs, comme des ondes sonores, partent de l'avant du véhicule à chaque coup de klaxon (ou de sifflet), grandissent et s'effacent en 0,7 s. Le son de la camionnette est un vrai petit klaxon à deux tons joués ensemble (une tierce majeure), en double « tut-tut » adouci ; un enregistrement CC0 le remplacera dès qu'il sera fourni (`EFFECT_FILES`).
>
> **Une animation pour chaque action, les mêmes partout** (même date, demande : un enfant sans le son doit tout voir ; animations communes = moins de code). Le vocabulaire :
> - **Confettis** = une réussite ou un ajout : tout est chargé (interface), un nouvel ami dans l'album (une gerbe en 3D aux mêmes couleurs, `ConfettiBurst`, `PALETTE.confetti`).
> - **Apparition en grossissant** = une récompense : l'étoile, les nouvelles récompenses, la coche verte de l'entraînement.
> - **Petit saut** = « c'est pris en compte » : un produit pris au chargement, l'icône de la musique en pause. Pas dans le carnet : la grande image change sans bouger (retour de test du 16/12/2026 : trop d'animations). Une seule animation CSS, qui s'ajoute à la position de n'importe quel élément.
> - **Vol vers la cargaison, ou depuis elle** : un produit chargé vole vers le véhicule ; un objet ramassé sur la route vole jusque dans la benne ; à la livraison, chaque produit vole de la benne jusqu'à la table du marchand.
> - **Sélection** = la case se lève et grossit un peu (400 ms) : dans tous les menus, et sur le panneau du bord de route, où la planchette choisie se lève aussi. Seule la case qui vient d'être choisie bouge : dans le carnet, l'onglet déjà sélectionné reste immobile quand on change de choix.
> - **Ondes** = le klaxon. Les étincelles de la station de lavage restent à part : elles disent « c'est propre ».
>
> **Dépose animée** (même date, retour de test : « c'est instantané ») : chaque marchandise comptée arrive sur la table du marchand en petit arc depuis le véhicule, en grandissant jusqu'à sa taille (0,6 s, plus court que l'intervalle entre deux objets).

---

# 14. Audio et narration

## 14.1 Langue

La langue principale est le français.

Les consignes vocales doivent être adaptées à de jeunes enfants.

## 14.2 Voix

La voix du jeu est la **synthèse vocale du navigateur**.

> **Décision (16/12/2026, voix du jeu)** : des voix générées à l'avance ont été essayées puis abandonnées (près de 600 fichiers à maintenir). La synthèse du navigateur suffit pour les enfants, ne pèse rien et permettra facilement d'autres langues.
> - Le jeu choisit **la voix française la plus naturelle** proposée par l'ordinateur : voix « naturelles » ou « neuronales » d'abord, puis une voix douce connue (Denise, Amélie, Audrey…). Les voix robotiques ou comiques ne servent qu'en dernier recours.
> - Débit un peu lent (0,88) et **hauteur naturelle** (1,0) : une voix de synthèse aiguë sonne métallique.
> - Une voix en ligne qui échoue (hors ligne) est remplacée tout de suite par une voix locale, et la phrase est redite.
> - Les couleurs portent des **noms simples** (orange, bleu, vert, jaune, violet, rose, marron), même quand deux nuances partagent le même nom.
> - Réglages : `AUDIO.speech` et `AUDIO.voiceChoice` dans `src/config/audio.ts`.

## 14.3 Style de narration

La voix doit être :
- Calme.
- Chaleureuse.
- Naturelle.
- Claire.
- Lente sans être artificielle.

Les phrases doivent être courtes.

Éviter les explications longues.

## 14.4 Gestion des dialogues

Le système doit :
- Éviter les dialogues simultanés.
- Ne pas bloquer le gameplay pendant une phrase.
- Pouvoir interrompre une phrase si une nouvelle consigne prioritaire apparaît.
- Ne pas répéter automatiquement une instruction en boucle.

## 14.5 Sons

> **Sons fabriqués plus vrais** (16/12/2026, demande utilisateur) : les bruits restent fabriqués par le jeu (Web Audio), sans fichier. Les animaux ont maintenant une gorge et une bouche : « meuuuh », « ouaf ouaf », « miaou », « groin groin »… Le lion, le renard, l'abeille, le panda, la girafe et le perroquet ont leur propre cri. Le klaxon est plus rond, le train a un sifflet à vapeur, l'eau et les brosses font de vrais bruits d'eau et de frottement. Tous restent doux : le lion rugit comme une peluche. Page d'écoute : `npm run dev`, puis `/tools/sounds.html`.

Prévoir :
- Moteur doux.
- Roulement des roues.
- Klaxon.
- Sifflet du train.
- Chargement.
- Déchargement.
- Validation d'une action.
- Petite ambiance de village.
- Sons de commerces.

Les sons doivent être modérés.

Éviter les sons agressifs, stridents, soudains ou trop forts.

> **Note (15/12/2026, phase 7c)** : un moteur doux (synthétisé, sa hauteur suit la vitesse), de rares chants d'oiseaux, des sons d'interface enregistrés (UI Pack de Kenney, CC0), et de petits sons pour les bosses, flaques et marchandises tombées. Réglages : `src/config/audio.ts`.

## 14.6 Musique

La musique doit être :
- Douce.
- Discrète.
- Peu rythmée.
- Peu répétitive.
- Non envahissante.

> **Pas de réglage du son dans le jeu** (décision du porteur du projet, 16/12/2026) : le parent règle le niveau sonore sur l'ordinateur. Le jeu équilibre lui-même la voix, les effets et la musique (`AUDIO.volumes`). Seule la musique s'allume ou s'éteint, avec Y dans la pause.

Le jeu doit rester compréhensible sans musique.

---

# 15. Missions et progression

## 15.1 Durée

Les missions doivent être courtes.

Durées indicatives :
- Train : 1 à 2 minutes.
- Camionnette : 2 à 3 minutes.

Ce sont des repères, pas des limites imposées.

L'enfant doit pouvoir prendre son temps.

## 15.2 Indépendance

Chaque mission doit pouvoir être jouée indépendamment.

Ne pas imposer une longue campagne.

Ne pas rendre une mission indispensable pour accéder à une autre.

## 15.3 Récompenses

Les récompenses sont décoratives.

Exemples :
- Nouvelle couleur de camionnette.
- Nouveau klaxon.
- Décoration du véhicule.
- Décoration du dépôt.
- Nouveau wagon.
- Petit animal visiteur.
- Décoration de la carte.

Ne pas introduire :
- De monnaie virtuelle.
- De coffres aléatoires.
- De récompenses quotidiennes obligatoires.
- De séries de connexion.
- De récompenses qui disparaissent.
- De mécanismes incitant à jouer toujours plus longtemps.

> **Note (15/12/2026, phase 7)** : la première réussite d'une mission donne le sticker de son personnage et une couleur de véhicule, choisie dans le carnet. Un sticker gagné peut aussi être collé sur le toit du véhicule (carnet : ↑ ↓ choisissent l'onglet, ← → le sticker ou la couleur). Rien ne se perd, rien ne se compare.

> **Note (15/12/2026, « le village qui s'embellit »)** : la première réussite d'une mission ajoute aussi, pour toujours, une décoration autour du dépôt, dans un coin réservé à droite de la route de départ :
> - glacier : un étang avec des canards ;
> - marché : un potager ;
> - confiserie : un coin pique-nique ;
> - boulangerie : un moulin à farine ;
> - fleuriste : un jardin de fleurs ;
> - magasin de jouets : une tour belvédère ;
> - marchand de fruits : un verger ;
> - marchand de légumes : un petit potager de citrouilles et de champignons.
>
> Le progrès est concret et fini (« c'est moi qui ai fait ça »), jamais un compteur. Données : `VILLAGE_GIFTS`.
>
> **Album des amis** (même date) : chaque animal klaxonné de près (bord de route, surprises) rejoint pour toujours l'album, dans le garage. On n'y voit que les amis rencontrés, plus un « ? » tant qu'il en reste à découvrir, sans compteur.

> **Note (15/12/2026, retour de test : le petit défi)** :
> - Un animal du décor ne rejoint l'album que lorsque l'enfant l'a **klaxonné** de près. Le croiser ne suffit plus.
> - Son arrivée dans l'album s'accompagne d'un son scintillant, de confettis et d'une phrase : « Un nouvel ami dans ton album ! ».
> - Les commerçants ne sont plus dans l'album : ils ont déjà leur onglet, celui des mascottes.
>
> **Entraînement** (même date, demande utilisateur ; remplace l'ancien mode promenade) : la dernière carte du carrousel (cône de chantier, train et camionnette) fait découvrir le jeu **un geste à la fois**. Une voix et une grande image de la touche demandent le geste ; dès qu'il est fait, « Bravo ! » puis le geste suivant. Des points verts montrent l'avancée.
>
> 1. **Train** : avancer (↑), ralentir (↓), klaxonner (A).
> 2. **Camionnette**, qui repart du dépôt : tourner (← →), choisir une route à une bifurcation, ramasser un colis posé sur la route.
>
> Jamais d'échec ni d'attente : la touche pulse doucement après 6 s, une étape passe d'elle-même après 14 s (sans « bravo » pour ce qui n'a pas été fait), et une bifurcation finit par choisir une route. À la fin, « Bravo, tu es prêt pour les livraisons ! » et la carte de l'étoile, puis retour au village avec B. L'entraînement se refait autant qu'on veut ; il n'y a pas de promenade libre à la fin.
>
> **Au tout premier lancement**, l'entraînement est la seule carte : ni missions, ni points du carrousel, ni carnet (B). Une fois l'entraînement fini, les missions apparaissent et le carnet s'ouvre. Le carnet retient `trained` ; un ancien carnet avec des étoiles compte comme entraîné. L'idée d'un arrêt en gare pendant l'étape du train a été abandonnée : la route d'entraînement n'a pas de gare.
>
> **Crédits** (16/12/2026, demande utilisateur) : à l'accueil, une petite mention « Crédits » en bas à gauche, avec le bouton Y, affiche ou cache les crédits. À côté, une mention « Pause » montre la touche qui met en pause. Ils s'adressent aux **parents** : c'est la seule exception voulue à « tout se comprend sans lire » et à la taille des icônes, pour ne pas attirer l'enfant. Le panneau liste seulement ce que les licences demandent de citer. A, B ou Y le referment : un enfant qui l'ouvre par hasard n'est jamais bloqué. Détail complet : [CREDITS.md](CREDITS.md).
>
> **Pause** (même date) : A reprend, B revient à l'accueil (sauf depuis l'accueil), Y allume ou éteint la musique. En pause, rien d'autre ne s'affiche dessous.
>
> **Mascotte compagne** (même date) : la petite mascotte du toit saute de joie à la livraison et sursaute sur les bosses.
>
> **Musique** (même date, §14.6) : une petite mélodie joyeuse composée par le jeu (gamme pentatonique, basse douce), **coupée par défaut**, allumée ou éteinte avec Y dans la pause. Le carnet garde le choix. Réglages : `MUSIC` dans `src/config/audio.ts`.
>
> **Garage en onglets** (même date, retour de test : « je comprends rien ici ») : le grand véhicule de l'enfant en haut, et jusqu'à quatre onglets empilés à gauche (↑ ↓) : sa **couleur**, la petite **mascotte** sur son toit (un rond barré pour « pas de mascotte »), l'**album des amis** et **mes lettres** (§11.4). Une seule rangée de choix à la fois (← →), appliquée tout de suite au grand véhicule ; seulement ce qui est gagné, plus un « ? » quand il reste à découvrir. Le choix du klaxon est retiré : trop abstrait pour la valeur qu'il apportait.
>
> **Carnet en carrousels** (même date, retour de test) :
> - Chaque onglet montre **une seule rangée de 6 choix au plus**, comme un carrousel. La sélection avance case par case jusqu'au bord sans que la rangée bouge ; au bord, la flèche reste visible s'il y a une suite, et continuer fait défiler la rangée d'une case. Sur le dernier choix gagné, le « ? » se montre. La rangée et ses deux flèches restent dans la carte (avec 7, la flèche de droite débordait en 16:9) ; une flèche sans rien de son côté garde sa place, invisible.
> - Dans tous les menus, la case nouvellement sélectionnée se lève en 400 ms au lieu d'apparaître déjà levée (chaque menu est redessiné à chaque changement) ; au village, le point du carrousel grossit un peu.
> - L'album et « mes lettres » n'apparaissent qu'une fois remplis (un ami klaxonné, une lettre suivie) : une page vide avec un « ? » ne dit rien à un enfant.

> **Note (15/12/2026, retour de test)** : le carnet (« garage ») ne montre plus le nombre de marchandises livrées : il n'apportait rien à un jeune enfant ; il reste enregistré, sans être affiché. À partir du niveau 5, la lettre et sa petite image sont côte à côte, jamais l'une sur l'autre. L'invite « Branche une manette » est remplacée par des images : manette / touches fléchées.

> **Note (15/12/2026, retour de test)** : au chargement, chaque bonne marchandise s'envole de l'étagère jusqu'au véhicule. Quand tout est chargé, le véhicule fait un petit saut, quelques confettis pastel tombent doucement, puis il part tout seul après 2,2 s (A le fait partir tout de suite) : plus besoin de valider sur le véhicule. Le sticker choisi dans le carnet n'est plus un rond collé sur le toit : son personnage, en petit, est assis sur le toit comme une mascotte en peluche et regarde l'enfant. Le rappel de destination est un badge d'information (translucide, sans ombre), jamais un bouton.

## 15.4 Journal des livraisons

Prévoir un petit journal visuel.

Il peut montrer :
- Les missions terminées.
- Les commerces visités.
- Les marchandises livrées.
- Les décorations obtenues.

Le journal doit être consultatif, jamais compétitif.

---

# 16. MVP — Première mission jouable

La première version complète doit contenir une seule mission.

**Mission : Livraison de glaces chez Monsieur Ours.**

> **Note** : le glacier est aujourd'hui Monsieur Lion (§7.3), et la commande est tirée au hasard à chaque partie (§10.2).

Elle sert à valider l'architecture et toutes les mécaniques essentielles.

## 16.1 Déroulement

1. L'enfant arrive sur la carte.
2. Il sélectionne le glacier.
3. Monsieur Ours présente sa commande.
4. L'enfant découvre les glaces demandées.
5. Il charge deux glaces.
6. La camionnette démarre.
7. L'enfant avance sur la route.
8. Il arrive à une bifurcation.
9. Il observe deux panneaux.
10. Il choisit la direction du glacier.
11. La camionnette rejoint la destination.
12. L'enfant livre les glaces.
13. Monsieur Ours remercie l'enfant.
14. Une étoile apparaît dans le journal.
15. L'enfant peut recommencer ou revenir à la carte.

## 16.2 Fonctionnalités indispensables

Le MVP doit valider :
- Une scène 3D.
- Un décor miniature.
- Une camionnette.
- Une caméra de suivi.
- Une manette fonctionnelle.
- Un déplacement assisté.
- Une route prédéfinie.
- Une bifurcation.
- Un panneau.
- Un système de marchandises.
- Une commande.
- Une livraison.
- Un dialogue vocal ou son équivalent.
- Une validation de mission.
- Un retour à la carte.

## 16.3 Critère de réussite

Un enfant doit pouvoir réaliser la mission complète à la manette seule, ou au clavier seul, sans souris et sans intervention technique.

Il doit être impossible de bloquer définitivement la mission par une erreur de manipulation.

---

# 17. Architecture fonctionnelle

La logique du jeu doit être indépendante du rendu 3D.

Les règles de mission ne doivent pas être directement codées dans les composants visuels.

## 17.1 États de jeu

Prévoir au minimum :

- BOOT
- MAIN_MENU
- MISSION_MAP
- MISSION_INTRO
- ORDER_PRESENTATION
- LOADING
- DRIVING
- ROUTE_DECISION
- ARRIVAL
- DELIVERY
- MISSION_COMPLETE
- PAUSED

Chaque transition doit être explicite.

Ne pas disperser les changements d'état dans des conditions indépendantes difficiles à maintenir.

## 17.2 Données de mission

Les missions doivent être déclaratives.

Exemple de structure TypeScript :

```ts
interface Mission {
  id: string;
  destination: string;
  vehicle: "truck" | "train";
  difficulty: "easy" | "medium" | "hard";

  order: {
    productId: string;
    quantity: number;
  }[];

  route: {
    id: string;
    sign: string;
    direction: "left" | "right" | "straight";
  }[];
}
```

La structure peut évoluer, mais les missions ne doivent pas nécessiter de réécrire la logique de gameplay.

## 17.3 Systèmes indépendants

Prévoir des modules distincts pour :
- Gestion des missions.
- Gestion des commandes.
- Inventaire.
- Chargement.
- Livraison.
- Navigation.
- Conduite.
- Véhicules.
- Entrées manette.
- Audio.
- Dialogues.
- Progression.
- Difficulté.
- Rendu.
- Caméra.
- Interface.

## 17.4 Exemple d'organisation

```text
src/
  app/
    App.ts
    GameState.ts

  core/
    GameLoop.ts
    SceneManager.ts
    EventBus.ts

  game/
    mission/
      Mission.ts
      MissionManager.ts
      DeliveryValidator.ts

    inventory/
      Inventory.ts
      CargoManager.ts

    vehicles/
      Vehicle.ts
      Truck.ts
      Train.ts

    driving/
      RoadPath.ts
      AssistedSteering.ts
      TrainController.ts

    navigation/
      RouteManager.ts
      Junction.ts
      DirectionSign.ts

    education/
      LearningObjective.ts
      DifficultyProfile.ts

    progression/
      ProgressManager.ts
      DeliveryJournal.ts

  rendering/
    Renderer.ts
    CameraController.ts
    Diorama.ts
    ModelLoader.ts
    AnimationManager.ts

  input/
    GamepadManager.ts
    InputMapper.ts

  audio/
    AudioManager.ts
    DialogueManager.ts

  ui/
    MainMenu.ts
    MissionMap.ts
    OrderPanel.ts
    LoadingScreen.ts
    DeliveryScreen.ts
    PauseMenu.ts

  main.ts

assets/
  models/
  textures/
  audio/
    voices/
    effects/
    music/
  fonts/

tests/
  unit/
  integration/
  e2e/
```

Cette organisation est indicative. Ne pas créer des dizaines de fichiers vides uniquement pour respecter l'arborescence.

---

# 18. Choix technologiques

## 18.1 Technologies

Stack de référence :

- TypeScript.
- Three.js.
- Vite.
- WebGL 2.
- Gamepad API.
- Web Audio API.
- GLB / glTF.
- Vitest.
- Playwright.

## 18.2 Moteur 3D

Utiliser Three.js pour :
- La scène.
- Les modèles.
- Les matériaux.
- La caméra.
- Les lumières.
- Les animations.
- Le rendu.

Ne pas construire un moteur physique complexe pour le MVP.

Les véhicules utilisent des trajectoires prédéfinies et une conduite assistée.

## 18.3 Physique

Aucun moteur physique n'est nécessaire pour la première version.

La route est définie par des splines ou des waypoints.

La camionnette suit une trajectoire centrale.

La direction de l'enfant modifie la position de la camionnette dans une zone de confort.

Les interactions avec les marchandises peuvent être simulées par des animations simples.

Un moteur physique ne pourra être introduit que si une fonctionnalité réelle le justifie.

## 18.4 Rendu

Utiliser le renderer WebGL de Three.js.

Ne pas imposer WebGPU comme prérequis.

Le projet doit fonctionner dans un navigateur compatible WebGL 2.

## 18.5 Modèles 3D

Utiliser Blender pour créer ou préparer les modèles.

Format recommandé : GLB.

Les modèles doivent être :
- Simples.
- Légers.
- Optimisés.
- Cohérents visuellement.
- Réutilisables.

Éviter les modèles inutilement détaillés.

---

# 19. Performances

## 19.1 Plateformes

Le jeu doit fonctionner sur :
- Un ordinateur standard (fixe ou portable), sans carte graphique dédiée.
- Un navigateur récent : Chrome, Edge ou Firefox.

> **Décision (16/12/2026)** : le Raspberry Pi n'est plus une cible. Il fixait surtout des contraintes techniques ; le jeu se joue dans le navigateur d'un ordinateur standard. Il reste léger et fluide.

## 19.2 Objectif de fluidité

Objectif prioritaire :
- Déplacement fluide.
- Caméra stable.
- Entrées manette réactives.
- Absence de blocages visibles.
- Temps de chargement raisonnable.

Viser 60 FPS lorsque le matériel le permet.

Sur les appareils plus modestes, privilégier une fréquence stable plutôt que des pics de performance.

## 19.3 Optimisations

Prévoir :
- Géométries simples.
- Réutilisation des matériaux.
- Réutilisation des géométries.
- Instancing pour les éléments répétés.
- Textures de taille raisonnable.
- Peu de lumières dynamiques.
- Ombres limitées.
- Peu de transparence.
- Pas de post-processing coûteux.
- Pas de simulations physiques inutiles.
- Chargement progressif des ressources.
- Libération des ressources inutilisées.

## 19.4 Qualité adaptative

Prévoir plusieurs niveaux :

**Qualité élevée**
- PC suffisamment puissant.
- Ombres simples.
- Résolution supérieure.
- Décor plus détaillé.

**Qualité standard**
- Réglage de référence.

**Qualité réduite**
- Matériel limité.
- Moins de décor.
- Ombres désactivées ou simplifiées.
- Résolution de rendu réduite.
- Animations décoratives réduites.

La qualité réduite ne doit pas diminuer la lisibilité du gameplay.

## 19.5 Surveillance

Utiliser les informations de performance de Three.js pendant le développement.

Surveiller :
- Nombre d'appels de rendu.
- Nombre de triangles.
- Nombre de textures.
- Utilisation mémoire.
- Temps de rendu.
- Stabilité du framerate.

Éviter les fuites mémoire lors du changement de mission.

---

# 20. Fonctionnement hors ligne

Le jeu doit fonctionner sans connexion Internet après installation.

Toutes les ressources nécessaires doivent être locales :
- Modèles 3D.
- Textures.
- Sons.
- Voix.
- Musique.
- Polices.
- Code.
- Données des missions.

Ne pas charger de dépendances depuis un CDN en production.

Ne pas dépendre d'une API distante.

Le jeu peut être servi par un petit serveur HTTP local.

Le navigateur peut être lancé en mode kiosque sur Linux.

Une PWA peut être envisagée si elle apporte un bénéfice concret, mais elle n'est pas obligatoire.

Le fonctionnement hors ligne doit être testé en coupant réellement la connexion réseau.

---

# 21. Interface utilisateur

## 21.1 Principes

L'interface doit être :
- Simple.
- Lisible à distance.
- Peu chargée.
- Adaptée à la manette.
- Compréhensible sans savoir lire.

## 21.2 Icônes

Privilégier les illustrations et pictogrammes.

Les textes doivent rester courts.

Les icônes doivent être suffisamment grandes pour être reconnues facilement.

Ne pas afficher simultanément un grand nombre d'informations.

## 21.3 Feedback

Toute action importante doit recevoir une confirmation :
- Visuelle.
- Sonore lorsque cela est utile.
- Vocale si nécessaire.

Le feedback ne doit pas être intrusif.

## 21.4 Pause

Le jeu doit pouvoir être mis en pause à tout moment.

La reprise doit restaurer l'état exact de la mission.

Aucune progression ne doit être perdue en raison d'une pause.

---

# 22. Accessibilité et confort

Prévoir :
- Son réglé sur l'ordinateur par le parent, pas dans le jeu (§14.6).
- Contrôles simples.
- Assistance à la conduite.
- Aides visuelles.
- Absence de pression temporelle.
- Possibilité de faire une pause à tout moment.

Le jeu doit rester compréhensible sans audio.

Il doit également rester agréable sans animations décoratives.

Ne pas faire dépendre la compréhension d'une information uniquement d'une couleur : associer les couleurs à des images, formes ou symboles.

---

# 23. Sauvegarde et données

La progression peut être sauvegardée localement.

Données possibles :
- Missions terminées.
- Récompenses décoratives obtenues.
- Musique allumée ou éteinte.
- Niveau d'assistance.
- Configuration de la manette.

Ne pas stocker d'informations personnelles concernant les enfants.

Aucun compte utilisateur ne doit être nécessaire.

La sauvegarde doit être tolérante aux erreurs et aux interruptions.

Si une sauvegarde est absente ou corrompue, le jeu doit pouvoir repartir dans un état initial jouable.

---

# 24. Tests et critères de validation

## 24.1 Tests fonctionnels

Vérifier :
- Démarrage du jeu.
- Détection de manette.
- Navigation dans les menus.
- Sélection d'une mission.
- Affichage de la commande.
- Chargement des produits.
- Déplacement de la camionnette.
- Freinage.
- Direction assistée.
- Choix d'une bifurcation.
- Arrivée à destination.
- Livraison.
- Validation de mission.
- Retour à la carte.
- Pause et reprise.

## 24.2 Tests de robustesse

Vérifier :
- Mauvais produit sélectionné.
- Mauvaise direction choisie.
- Absence d'action pendant une longue période.
- Appui prolongé sur un bouton.
- Plusieurs boutons appuyés simultanément.
- Déconnexion de la manette.
- Reconnexion de la manette.
- Pause pendant un dialogue.
- Pause pendant un déplacement.
- Reprise après pause.
- Redémarrage du navigateur.

Aucune de ces situations ne doit provoquer un blocage définitif.

## 24.3 Tests visuels

Vérifier :
- Lisibilité des panneaux.
- Visibilité du véhicule.
- Lisibilité des marchandises.
- Absence de surcharge visuelle.
- Absence d'animations décoratives trop nombreuses.
- Stabilité de la caméra.
- Lisibilité de l'interface.
- Cohérence des couleurs.
- Cohérence des modèles.

## 24.4 Tests sur matériel réel

Tester sur :
- Un ordinateur portable ordinaire.
- Chrome, Edge et Firefox.

Vérifier :
- Fluidité.
- Temps de chargement.
- Température et stabilité en session prolongée.
- Détection de manette.
- Son.
- Fonctionnement hors ligne.
- Compatibilité du navigateur.

## 24.5 Tests avec les enfants

Lorsque cela est possible, observer les enfants pendant une session.

Ne pas leur expliquer systématiquement les actions.

Observer :
- Comprennent-ils la commande ?
- Reconnaissent-ils les marchandises ?
- Savent-ils charger les produits ?
- Comprennent-ils les panneaux ?
- Peuvent-ils utiliser la manette ?
- Les indications sont-elles suffisantes ?
- Certains éléments détournent-ils leur attention ?
- Les animations sont-elles trop nombreuses ?
- Le rythme est-il adapté ?
- Ont-ils envie de recommencer ?

L'objectif est de simplifier le jeu si nécessaire, et non de demander à l'enfant de s'adapter à une interface compliquée.

---

# 25. Phases de développement

Respecter l'ordre suivant.

## Phase 0 — Fondations techniques

Objectifs :
- Créer le projet Vite.
- Configurer TypeScript.
- Installer Three.js.
- Mettre en place le renderer.
- Créer la boucle de jeu.
- Ajouter la gestion des erreurs.
- Ajouter la détection WebGL 2.
- Ajouter la gestion de la manette.

Résultat attendu :
Une application web fonctionnelle avec une scène 3D simple.

## Phase 1 — Monde miniature

Objectifs :
- Terrain.
- Route.
- Quelques maisons.
- Arbres.
- Éclairage doux.
- Décor miniature.
- Caméra derrière le véhicule.

Résultat attendu :
Une scène visuellement cohérente et calme.

## Phase 2 — Camionnette et conduite

Objectifs :
- Modèle de camionnette.
- Déplacement sur une trajectoire.
- Accélération.
- Freinage.
- Direction assistée.
- Roues animées.
- Caméra de suivi.
- Limitation de sortie de route.

Résultat attendu :
Une camionnette contrôlable à la manette.

## Phase 3 — Commandes et marchandises

Objectifs :
- Catalogue de produits.
- Inventaire.
- Commande.
- Interface de chargement.
- Sélection des marchandises.
- Feedback positif.
- Protection contre les erreurs.

Résultat attendu :
Une commande complète peut être chargée dans la camionnette.

## Phase 4 — Navigation

Objectifs :
- Routes.
- Bifurcations.
- Panneaux.
- Choix de direction.
- Assistance en cas d'erreur.
- Parcours de récupération.

Résultat attendu :
L'enfant peut suivre un parcours et choisir une destination.

## Phase 5 — Livraison

Objectifs :
- Détection d'arrivée.
- Déchargement.
- Personnage commerçant.
- Dialogue.
- Validation de mission.
- Récompense décorative.
- Retour à la carte.

Résultat attendu :
La mission complète est jouable de bout en bout.

## Phase 6 — Train

Objectifs :
- Modèle de train.
- Rails.
- Déplacement automatique.
- Accélération et freinage.
- Arrêts en gare.
- Sifflet.
- Livraison par train.

Résultat attendu :
Une deuxième expérience de jeu complète.

## Phase 7 — Contenu et pédagogie

Objectifs :
- Ajouter les six commerces.
- Ajouter les marchandises.
- Ajouter des missions.
- Ajouter les difficultés.
- Ajouter les lettres et chiffres.
- Ajouter le journal.
- Ajouter les récompenses décoratives.

Résultat attendu :
Une première version de jeu avec plusieurs missions.

## Phase 8 — Audio, confort et optimisation

Objectifs :
- Voix française.
- Sons.
- Musique.
- Réglages.
- Animations finales.
- Optimisation.
- Tests hors ligne.
- Tests de robustesse.
- Tests avec les enfants.

Résultat attendu :
Une version stable et agréable à utiliser.

---

# 26. Règles de qualité du code

Le code doit être :
- Typé.
- Modulaire.
- Lisible.
- Documenté lorsque nécessaire.
- Testable.
- Sans dépendances inutiles.
- Sans duplication excessive.

Éviter :
- Les fichiers gigantesques.
- Les classes qui gèrent tout.
- Les dépendances circulaires.
- Les constantes dispersées.
- Les états globaux incontrôlés.
- Les événements non nettoyés.
- Les timers oubliés.
- Les ressources GPU non libérées.

Centraliser les paramètres :
- Vitesse.
- Accélération.
- Freinage.
- Sensibilité de direction.
- Amortissement caméra.
- Volumes audio.
- Niveaux de difficulté.
- Qualité graphique.
- Durées d'animation.

Ne pas disperser les valeurs magiques dans le code.

---

# 27. Règles absolues de conception

Les règles suivantes priment sur toute autre décision.

1. L'enfant ne doit jamais être puni pour une erreur.
2. Une mission doit toujours pouvoir être terminée.
3. Aucun objet indispensable ne peut être perdu définitivement.
4. Le véhicule ne doit jamais être détruit ou bloqué.
5. Il ne doit jamais être nécessaire de faire marche arrière.
6. Le jeu ne doit jamais imposer de pression temporelle.
7. L'environnement doit rester visuellement calme.
8. Les animations d'arrière-plan doivent être rares et lentes.
9. Les informations essentielles doivent être immédiatement identifiables.
10. La caméra doit rester stable et confortable.
11. Les commandes doivent être simples et cohérentes.
12. La manette doit suffire à jouer ; le clavier aussi.
13. Le jeu doit fonctionner hors ligne.
14. Les dialogues ne doivent pas bloquer les actions.
15. Les récompenses ne doivent pas créer de mécanismes addictifs.
16. Le jeu doit rester compréhensible sans savoir lire.
17. Le jeu doit rester agréable sans musique.
18. La stabilité sur un ordinateur standard est une priorité.
19. La simplicité prime sur la complexité technique.
20. Le confort de l'enfant prime sur le spectaculaire.

---

# 28. Définition de « terminé »

Une fonctionnalité est considérée comme terminée uniquement si :

- Elle fonctionne réellement.
- Elle a été testée.
- Elle ne bloque pas le jeu.
- Elle respecte les règles de conception.
- Elle fonctionne avec une manette lorsque nécessaire.
- Elle ne surcharge pas l'expérience.
- Elle ne crée pas de régression sur les fonctionnalités précédentes.
- Sa documentation est à jour.

Une scène 3D qui s'affiche n'est pas un jeu terminé.

Un véhicule qui bouge n'est pas une conduite terminée.

Une commande qui s'affiche n'est pas un système de chargement terminé.

Une mission n'est terminée que lorsqu'un enfant peut la réaliser entièrement et de façon autonome.

---

# 29. Première tâche confiée à Claude Code

Après lecture de ce document, ne commence pas par développer toutes les fonctionnalités.

Commence par :

1. Examiner le dépôt.
2. Présenter brièvement son état.
3. Vérifier les outils et dépendances existants.
4. Proposer une architecture adaptée à l'état réel du projet.
5. Créer ou mettre à jour les fichiers de documentation nécessaires.
6. Mettre en place les fondations du projet.
7. Créer une scène 3D miniature simple.
8. Ajouter un terrain.
9. Ajouter une route.
10. Ajouter une camionnette provisoire.
11. Ajouter une caméra de troisième personne.
12. Détecter une manette.
13. Permettre à la camionnette d'avancer, de freiner et de tourner avec assistance.
14. Vérifier que la camionnette reste sur la route.
15. Vérifier que la caméra reste stable.
16. Vérifier que la scène reste visuellement calme.

Ne développe pas encore :
- Les six commerces.
- Les missions complètes.
- Le système de progression.
- Les récompenses.
- Le train.
- Les dialogues définitifs.

Le premier objectif est une base technique propre, stable et jouable.

À la fin, fournir :
- Les fichiers créés.
- Les commandes pour lancer le projet.
- Les commandes pour effectuer les tests.
- Les fonctionnalités réellement opérationnelles.
- Les problèmes connus.
- La prochaine étape proposée.

> **Note de suivi (décision du porteur du projet, 14.12.2026) :** le périmètre de la première session a été étendu jusqu'à la Mission 001 complète (§16), implémentée d'une traite puis validée par un test final. Voir `DEVELOPMENT_ROADMAP.md`.

---

# 30. Documentation complémentaire du projet

Le dépôt doit idéalement contenir :

```text
/
├── CLAUDE.md
├── README.md
├── LICENSE.md
├── docs/
│   ├── GAME_DESIGN_DOCUMENT.md
│   ├── TECHNICAL_ARCHITECTURE.md
│   ├── DEVELOPMENT_ROADMAP.md
│   └── CREDITS.md
├── package.json
├── index.html
├── src/
├── assets/
└── tests/
```

Rôle des documents :

- `CLAUDE.md` : instructions permanentes destinées à Claude Code.
- `GAME_DESIGN_DOCUMENT.md` : vision, gameplay, règles et expérience enfant.
- `TECHNICAL_ARCHITECTURE.md` : architecture logicielle et décisions techniques.
- `DEVELOPMENT_ROADMAP.md` : étapes de développement et état d'avancement.
- `CREDITS.md` : origine et licence des modèles, icônes et sons.
- `README.md` : installation, lancement et utilisation.
- `LICENSE.md` : licence du jeu, gratuit et sans utilisation commerciale (PolyForm Noncommercial 1.0.0).

Toute la documentation est en Markdown dans `docs/`, avec des schémas Mermaid quand ils aident. Seuls `README.md`, `LICENSE.md` et `CLAUDE.md` restent à la racine, où GitHub et Claude Code les cherchent.

Si une décision de conception évolue, mettre à jour les documents concernés.

Ne pas laisser plusieurs documents se contredire.

---

# 31. Seuils chiffrés (ajout)

> Ajout au GDD v1.0. Ces valeurs rendent les règles des sections 5, 6, 11, 14 et 21 **vérifiables**. Elles sont reprises dans `src/config/` (source unique dans le code) et peuvent être ajustées après observation des enfants.

| Domaine | Seuil |
|---|---|
| Icônes d'interface | ≥ 10 % de la hauteur d'écran ; lisibles à 3 m sur un téléviseur |
| Informations simultanées | 3 au maximum à l'écran (hors décor) |
| Animations décoratives | 1 seule grande animation à la fois près du véhicule ; micro-animations continues autorisées (exception du §5.3, 15/12/2026) ; période ≥ 2 s ; faible amplitude |
| Aides pulsées (gameplay) | période ≥ 2 s ; variation d'intensité douce, jamais de clignotement |
| Voix | ≥ 3 s de silence entre deux phrases non prioritaires (les étiquettes de menu, déclenchées par l’enfant, font exception : `AUDIO.labelDelay`) ; une consigne répétée au plus une fois, ensuite seulement des aides visuelles |
| Transitions | fondus ≥ 400 ms ; aucun changement d'étape sans action de l'enfant, sauf la célébration (≤ 4 s), le départ une fois tout chargé (2,2 s) et, à l'entraînement, une étape sans réponse (14 s) |
| Aide d'inactivité | après 8 s sans action à un moment de choix |
| Bifurcations | panneau visible ≥ 6 s avant le point de décision à vitesse maximale ; la camionnette s'arrête et attend sans limite si aucun choix n'est fait |
| Camionnette | rampe d'accélération ≥ 1,5 s jusqu'à la vitesse maximale ; vitesse minimale de croisière > 0 (la camionnette avance toujours sans action) ; vitesse jamais négative |
| Caméra | rotation ≤ 45°/s ; aucun zoom ; aucun tremblement |

---

# Annexe A — Propositions complémentaires (ajout, à valider en observant les enfants)

> Ajout au GDD v1.0. Chaque proposition est simple, passe le test du §5.7 et sert d'abord le plaisir de l'enfant. Le statut indique ce qui est déjà en place.

| # | Proposition | Pourquoi | Statut |
|---|---|---|---|
| A1 | **Triple correspondance** : la même image (même forme, même couleur) sur la commande, sur le panneau et sur l'enseigne du commerce. | L'enfant de 3 ans relie « ce que je porte » à « où je vais » sans lire ; respecte le §22 (jamais la couleur seule). | MVP |
| A2 | **Marchandise visible sur la camionnette** pendant tout le trajet. | Le chargement et la quantité deviennent concrets. | MVP |
| A3 | **Comptage incarné au déchargement** : les objets sortent un par un, la voix compte « un… deux ! ». | Moment d'apprentissage le plus naturel de la mission. | MVP |
| A4 | **Klaxon qui fait réagir** : klaxonner près d'un animal le fait saluer, une fois, lentement. | Relation de cause à effet très gratifiante à 3 ans. | Fait (phase 7) |
| A5 | **Aide d'inactivité silencieuse** : après 8 s sans action à un moment de choix, l'icône du bouton utile pulse doucement. | Aide sans voix en boucle (§14.4). | MVP |
| A6 | **Profils animaux sans données personnelles** : chaque enfant choisit un animal-avatar (pas de prénom), qui garde son journal et ses réglages d'aide. | Deux enfants, deux niveaux (§3.1, §23). | Remplacé : le niveau se choisit à l'écran avant chaque mission (15/12/2026) |
| A7 | **Coin parent caché** : maintenir Start 3 s ouvre les réglages (assistance, qualité ; pas de volume, voir §14.6). | Les enfants ne tombent pas dessus par hasard. | Phase 8 |
| A8 | **Rituel de fin douce** (option parent, désactivé par défaut) : après N missions, le village « va dormir », lumière qui baisse lentement, au revoir. | Arrêter l'écran sans conflit. | Phase 8 |
| A9 | **Jeu à deux sans multijoueur** : toutes les manettes branchées pilotent la même camionnette. | Le grand klaxonne ou choisit pendant que le petit conduit, sans mode à coder. | MVP |
| A10 | **Vibration légère** (option, désactivée par défaut) : une impulsion douce à la livraison si la manette la supporte. | Retour tactile agréable. | Phase 8 |
| A11 | **Lumière fixe** : pas de cycle jour/nuit. | Aucun changement de luminosité (§5.6). | MVP |
